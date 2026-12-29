const mongoose = require('mongoose');

const StockReservation = require('../models/StockReservation');
const ProductVariant = require('../models/ProductVariant');
const Warehouse = require('../models/Warehouse');
const SalesOrder = require('../models/SalesOrder');
const { reserveStock, releaseReservation, fulfillReservation } = require('../services/InventoryService');

async function validateVariantWarehouse(variant, warehouse) {
  if (!mongoose.isValidObjectId(variant) || !mongoose.isValidObjectId(warehouse)) {
    return false;
  }

  const [variantExists, warehouseExists] = await Promise.all([
    ProductVariant.exists({ _id: variant, status: { $ne: 'DELETED' } }),
    Warehouse.exists({ _id: warehouse, status: { $ne: 'DELETED' } }),
  ]);

  return Boolean(variantExists && warehouseExists);
}

async function validateReferenceForReservation(referenceType, referenceId) {
  if (!mongoose.isValidObjectId(referenceId)) {
    return false;
  }

  switch (referenceType) {
    case 'SALES_ORDER':
      return Boolean(await SalesOrder.exists({ _id: referenceId }));
    case 'POS_ORDER':
      return Boolean(await SalesOrder.exists({ _id: referenceId }));
    case 'DELIVERY':
      return Boolean(await SalesOrder.exists({ _id: referenceId }));
    default:
      return false;
  }
}

async function listStockReservations(req, res) {
  try {
    const { status, warehouse, variant, referenceType } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (warehouse && mongoose.isValidObjectId(warehouse)) filter.warehouse = warehouse;
    if (variant && mongoose.isValidObjectId(variant)) filter.variant = variant;
    if (referenceType) filter.referenceType = referenceType;

    const reservations = await StockReservation.find(filter)
      .populate('variant', 'sku name sellingPrice')
      .populate('warehouse', 'name code')
      .populate('reservedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ count: reservations.length, reservations });
  } catch (error) {
    console.error('List stock reservations error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getStockReservation(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Reservation ID must be valid' });
    }

    const reservation = await StockReservation.findById(id)
      .populate('variant', 'sku name sellingPrice')
      .populate('warehouse', 'name code')
      .populate('reservedBy', 'firstName lastName email')
      .lean();

    if (!reservation) {
      return res.status(404).json({ message: 'Stock reservation not found' });
    }

    return res.status(200).json({ reservation });
  } catch (error) {
    console.error('Get stock reservation error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createStockReservation(req, res) {
  try {
    const { variant, warehouse, quantity, referenceType, referenceId, notes, metadata } = req.body;

    if (!variant || !mongoose.isValidObjectId(variant)) {
      return res.status(400).json({ message: 'variant must be a valid ProductVariant ID' });
    }

    if (!warehouse || !mongoose.isValidObjectId(warehouse)) {
      return res.status(400).json({ message: 'warehouse must be a valid Warehouse ID' });
    }

    if (!referenceType || !['SALES_ORDER', 'POS_ORDER', 'DELIVERY'].includes(referenceType)) {
      return res.status(400).json({ message: 'referenceType must be SALES_ORDER, POS_ORDER, or DELIVERY' });
    }

    if (!referenceId || !mongoose.isValidObjectId(referenceId)) {
      return res.status(400).json({ message: 'referenceId is required and must be a valid ObjectId' });
    }

    if (!(await validateReferenceForReservation(referenceType, referenceId))) {
      return res.status(404).json({ message: `No ${referenceType} found for the provided referenceId` });
    }

    if (typeof quantity !== 'number' || Number.isNaN(quantity) || quantity <= 0) {
      return res.status(400).json({ message: 'quantity must be a positive number' });
    }

    if (!(await validateVariantWarehouse(variant, warehouse))) {
      return res.status(404).json({ message: 'Variant or warehouse not found' });
    }

    const variantDoc = await ProductVariant.findById(variant).lean();
    const result = await reserveStock({
      variant,
      warehouse,
      product: variantDoc.product,
      quantity,
      referenceType,
      referenceId,
      reservedBy: req.user._id,
      notes,
      metadata,
    });

    return res.status(201).json({
      success: true,
      message: 'Stock reserved successfully',
      data: result,
    });
  } catch (error) {
    console.error('Create stock reservation error:', error);
    return res.status(400).json({ message: error.message || 'Unable to reserve stock' });
  }
}

async function releaseStockReservation(req, res) {
  try {
    const { id } = req.params;
    const { quantity, notes } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Reservation ID must be valid' });
    }

    const result = await releaseReservation({
      reservationId: id,
      quantity,
      releasedBy: req.user._id,
      notes,
    });

    return res.status(200).json({
      success: true,
      message: 'Stock reservation released successfully',
      data: result,
    });
  } catch (error) {
    console.error('Release stock reservation error:', error);
    return res.status(400).json({ message: error.message || 'Unable to release reservation' });
  }
}

async function fulfillStockReservation(req, res) {
  try {
    const { id } = req.params;
    const { quantity, notes } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Reservation ID must be valid' });
    }

    const result = await fulfillReservation({
      reservationId: id,
      quantity,
      performedBy: req.user._id,
      notes,
    });

    return res.status(200).json({
      success: true,
      message: 'Stock reservation fulfilled successfully',
      data: result,
    });
  } catch (error) {
    console.error('Fulfill stock reservation error:', error);
    return res.status(400).json({ message: error.message || 'Unable to fulfill reservation' });
  }
}

async function cancelStockReservation(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Reservation ID must be valid' });
    }

    const reservation = await StockReservation.findById(id);
    if (!reservation) {
      return res.status(404).json({ message: 'Stock reservation not found' });
    }

    if (reservation.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Reservation is already cancelled' });
    }

    const releaseQty = reservation.reservedQuantity || 0;
    if (releaseQty > 0) {
      await releaseReservation({
        reservationId: id,
        quantity: releaseQty,
        releasedBy: req.user._id,
        notes: 'Cancelled reservation',
      });
    }

    reservation.status = 'CANCELLED';
    reservation.releasedAt = new Date();
    await reservation.save();

    return res.status(200).json({
      success: true,
      message: 'Stock reservation cancelled successfully',
      data: { reservation },
    });
  } catch (error) {
    console.error('Cancel stock reservation error:', error);
    return res.status(400).json({ message: error.message || 'Unable to cancel reservation' });
  }
}

module.exports = {
  listStockReservations,
  getStockReservation,
  createStockReservation,
  releaseStockReservation,
  fulfillStockReservation,
  cancelStockReservation,
};
