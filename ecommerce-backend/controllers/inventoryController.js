const mongoose = require('mongoose');

const InventoryBalance = require('../models/InventoryBalance');
const InventoryTransaction = require('../models/InventoryTransaction');
const ProductVariant = require('../models/ProductVariant');
const Warehouse = require('../models/Warehouse');
const { applyInventoryTransaction, getInventorySummary } = require('../services/InventoryService');

const VALID_TRANSACTION_TYPES = [
  'OPENING_BALANCE',
  'PURCHASE_RECEIPT',
  'PURCHASE',
  'SALE',
  'SALES_RETURN',
  'PURCHASE_RETURN',
  'RETURN',
  'ADJUSTMENT',
  'TRANSFER_IN',
  'TRANSFER_OUT',
  'DAMAGE',
  'LOSS',
  'FOUND',
  'RESERVATION',
  'RELEASE_RESERVATION',
  'COUNT_ADJUSTMENT',
];

async function validateInventoryAccess({ variant, warehouse }) {
  if (!mongoose.isValidObjectId(variant) || !mongoose.isValidObjectId(warehouse)) {
    return false;
  }

  const [variantExists, warehouseExists] = await Promise.all([
    ProductVariant.exists({ _id: variant, status: { $ne: 'DELETED' } }),
    Warehouse.exists({ _id: warehouse, status: { $ne: 'DELETED' } }),
  ]);

  return Boolean(variantExists && warehouseExists);
}

async function listInventoryBalances(req, res) {
  try {
    const { variant, warehouse } = req.query;
    const filter = {};

    if (variant && mongoose.isValidObjectId(variant)) filter.variant = variant;
    if (warehouse && mongoose.isValidObjectId(warehouse)) filter.warehouse = warehouse;

    const balances = await InventoryBalance.find(filter)
      .populate('product', 'name slug')
      .populate('variant', 'sku name sellingPrice status')
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: balances.length,
      balances,
    });
  } catch (error) {
    console.error('List inventory balances error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getInventoryDashboard(_req, res) {
  try {
    const [totals, lowStockItems, recentTransactions, warehouseCount, variants] = await Promise.all([
      InventoryBalance.aggregate([
        {
          $group: {
            _id: null,
            stockRecords: { $sum: 1 },
            totalOnHand: { $sum: '$quantity' },
            totalReserved: { $sum: '$reservedQuantity' },
            totalAvailable: { $sum: '$availableQuantity' },
            lowStockCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gt: ['$availableQuantity', 0] },
                      { $lte: ['$availableQuantity', { $max: ['$reorderLevel', '$lowStockThreshold'] }] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            outOfStockCount: {
              $sum: { $cond: [{ $lte: ['$availableQuantity', 0] }, 1, 0] },
            },
          },
        },
      ]),
      InventoryBalance.find({
        availableQuantity: { $gt: 0 },
        $expr: { $lte: ['$availableQuantity', { $max: ['$reorderLevel', '$lowStockThreshold'] }] },
      })
        .populate('product', 'name slug')
        .populate('variant', 'sku name sellingPrice status')
        .populate('warehouse', 'name code')
        .sort({ availableQuantity: 1 })
        .limit(10)
        .lean(),
      InventoryTransaction.find()
        .populate('variant', 'sku name')
        .populate('warehouse', 'name code')
        .populate('performedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Warehouse.countDocuments({ status: { $ne: 'DELETED' } }),
      InventoryBalance.distinct('variant'),
    ]);

    return res.status(200).json({
      metrics: {
        stockRecords: totals[0]?.stockRecords || 0,
        trackedVariants: variants.length,
        warehouses: warehouseCount,
        totalOnHand: totals[0]?.totalOnHand || 0,
        totalReserved: totals[0]?.totalReserved || 0,
        totalAvailable: totals[0]?.totalAvailable || 0,
        lowStockCount: totals[0]?.lowStockCount || 0,
        outOfStockCount: totals[0]?.outOfStockCount || 0,
      },
      lowStockItems,
      recentTransactions,
    });
  } catch (error) {
    console.error('Get inventory dashboard error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getInventoryBalance(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Inventory balance ID must be valid' });
    }

    const balance = await InventoryBalance.findById(id)
      .populate('product', 'name slug')
      .populate('variant', 'sku name sellingPrice status')
      .populate('warehouse', 'name code')
      .lean();

    if (!balance) {
      return res.status(404).json({ message: 'Inventory balance not found' });
    }

    return res.status(200).json({ balance });
  } catch (error) {
    console.error('Get inventory balance error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateInventoryBalance(req, res) {
  try {
    const { id } = req.params;
    const fields = ['reorderLevel', 'lowStockThreshold', 'safetyStock'];
    const providedFields = Object.keys(req.body || {});

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Inventory balance ID must be valid' });
    }

    if (providedFields.length === 0 || providedFields.some((field) => !fields.includes(field))) {
      return res.status(400).json({ message: 'Only reorderLevel, lowStockThreshold, and safetyStock can be updated' });
    }

    for (const field of providedFields) {
      const value = req.body[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return res.status(400).json({ message: `${field} must be a non-negative number` });
      }
    }

    const balance = await InventoryBalance.findById(id);
    if (!balance) {
      return res.status(404).json({ message: 'Inventory balance not found' });
    }

    for (const field of providedFields) balance[field] = req.body[field];
    await balance.save();

    await balance.populate([
      { path: 'product', select: 'name slug' },
      { path: 'variant', select: 'sku name sellingPrice status' },
      { path: 'warehouse', select: 'name code' },
    ]);

    return res.status(200).json({ message: 'Inventory thresholds updated', balance });
  } catch (error) {
    console.error('Update inventory balance error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listInventoryTransactions(req, res) {
  try {
    const { variant, warehouse, type } = req.query;
    const filter = {};

    if (variant && mongoose.isValidObjectId(variant)) filter.variant = variant;
    if (warehouse && mongoose.isValidObjectId(warehouse)) filter.warehouse = warehouse;
    if (type && VALID_TRANSACTION_TYPES.includes(type)) filter.type = type;

    const transactions = await InventoryTransaction.find(filter)
      .populate('variant', 'sku name')
      .populate('warehouse', 'name code')
      .populate('performedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error('List inventory transactions error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getInventoryTransaction(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Inventory transaction ID must be valid' });
    }

    const transaction = await InventoryTransaction.findById(id)
      .populate('variant', 'sku name')
      .populate('warehouse', 'name code')
      .populate('performedBy', 'firstName lastName email')
      .lean();

    if (!transaction) {
      return res.status(404).json({ message: 'Inventory transaction not found' });
    }

    return res.status(200).json({ transaction });
  } catch (error) {
    console.error('Get inventory transaction error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createInventoryTransaction(req, res) {
  try {
    const {
      variant,
      warehouse,
      type,
      quantity,
      unitCost = 0,
      reason = '',
      referenceType = null,
      referenceId = null,
      notes = '',
      metadata = {},
    } = req.body;

    if (!variant || !mongoose.isValidObjectId(variant)) {
      return res.status(400).json({ message: 'variant must be a valid ProductVariant ID' });
    }

    if (!warehouse || !mongoose.isValidObjectId(warehouse)) {
      return res.status(400).json({ message: 'warehouse must be a valid Warehouse ID' });
    }

    if (!type || !VALID_TRANSACTION_TYPES.includes(type)) {
      return res.status(400).json({ message: 'type is invalid' });
    }

    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
      return res.status(400).json({ message: 'quantity must be a non-negative number' });
    }

    const variantDoc = await ProductVariant.findById(variant).lean();
    if (!variantDoc || variantDoc.status === 'DELETED') {
      return res.status(404).json({ message: 'Product variant not found' });
    }

    const warehouseDoc = await Warehouse.findById(warehouse).lean();
    if (!warehouseDoc || warehouseDoc.status === 'DELETED') {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    const result = await applyInventoryTransaction({
      variant,
      warehouse,
      product: variantDoc.product,
      type,
      quantity,
      unitCost,
      reason,
      referenceType,
      referenceId,
      performedBy: req.user._id,
      notes,
      metadata,
    });

    return res.status(201).json({
      message: 'Inventory transaction created successfully',
      transaction: result.transaction,
      balance: result.balance,
      summary: {
        previousQuantity: result.previousQuantity,
        nextQuantity: result.nextQuantity,
        previousReserved: result.previousReserved,
        nextReserved: result.nextReserved,
        previousAvailable: result.previousAvailable,
        availableAfter: result.availableAfter,
      },
    });
  } catch (error) {
    console.error('Create inventory transaction error:', error);
    return res.status(500).json({ message: error.message || 'Internal server error' });
  }
}

async function getInventorySummaryForWarehouse(req, res) {
  try {
    const { warehouseId } = req.params;

    if (!mongoose.isValidObjectId(warehouseId)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    const summary = await getInventorySummary({ warehouse: warehouseId });
    return res.status(200).json(summary);
  } catch (error) {
    console.error('Get inventory summary error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  getInventoryDashboard,
  listInventoryBalances,
  getInventoryBalance,
  updateInventoryBalance,
  listInventoryTransactions,
  getInventoryTransaction,
  createInventoryTransaction,
  getInventorySummaryForWarehouse,
};
