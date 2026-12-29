const mongoose = require('mongoose');

const Supplier = require('../models/Supplier');
const Warehouse = require('../models/Warehouse');
const ProductVariant = require('../models/ProductVariant');
const UserWarehouse = require('../models/UserWarehouse');
const PurchaseOrder = require('../models/PurchaseOrder');
const PurchaseOrderItem = require('../models/PurchaseOrderItem');
const GoodsReceipt = require('../models/GoodsReceipt');
const GoodsReceiptItem = require('../models/GoodsReceiptItem');
const inventoryService = require('../services/InventoryService');

function createHttpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function isAdminLikeRoleName(roleName) {
  if (!roleName) return false;
  return /admin/i.test(String(roleName));
}

function parseNonNegativeNumber(value, { fieldName, required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw createHttpError(`${fieldName} must be a valid non-negative number`, 400);
    }
    return 0;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed < 0) {
    throw createHttpError(`${fieldName} must be a valid non-negative number`, 400);
  }

  return parsed;
}

function parsePositiveNumber(value, { fieldName } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed <= 0) {
    throw createHttpError(`${fieldName} must be a valid positive number`, 400);
  }
  return parsed;
}

function withSession(query, session) {
  if (!session || !query || typeof query.session !== 'function') {
    return query;
  }

  return query.session(session);
}

async function supportsMongoTransactions() {
  const db = mongoose.connection && mongoose.connection.db;

  if (!db || typeof db.admin !== 'function') {
    return true;
  }

  try {
    const hello = await db.admin().command({ hello: 1 });
    return Boolean(hello && (hello.setName || hello.msg === 'isdbgrid'));
  } catch (_error) {
    return true;
  }
}

async function hasWarehouseAccessForUser({ user, warehouseId, session = null }) {
  if (!user || !user._id) return false;
  if (!mongoose.isValidObjectId(warehouseId)) return false;

  if (isAdminLikeRoleName(user.role?.name)) {
    return true;
  }

  const assignment = await withSession(
    UserWarehouse.exists({
      user: user._id,
      warehouse: warehouseId,
      status: 'ACTIVE',
    }),
    session
  );

  return Boolean(assignment);
}

function normalizePOStatus(totalOrdered, totalReceived, currentStatus = 'ORDERED') {
  if (currentStatus === 'CANCELLED') return 'CANCELLED';

  if (totalOrdered <= 0) {
    return currentStatus === 'DRAFT' ? 'DRAFT' : 'ORDERED';
  }

  if (totalReceived <= 0) return 'ORDERED';
  if (totalReceived < totalOrdered) return 'PARTIALLY_RECEIVED';
  return 'RECEIVED';
}

async function generateUniquePurchaseOrderNumber(session = null) {
  let attempts = 0;
  while (attempts < 10) {
    const candidate = `PO-${Date.now()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    const exists = await withSession(PurchaseOrder.exists({ purchaseOrderNumber: candidate }), session);
    if (!exists) return candidate;
    attempts += 1;
  }

  throw createHttpError('Unable to generate unique purchase order number', 500);
}

async function generateUniqueReceiptNumber(session = null) {
  let attempts = 0;
  while (attempts < 10) {
    const candidate = `GR-${Date.now()}-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`;
    const exists = await withSession(GoodsReceipt.exists({ receiptNumber: candidate }), session);
    if (!exists) return candidate;
    attempts += 1;
  }

  throw createHttpError('Unable to generate unique goods receipt number', 500);
}

async function listPurchaseOrders(req, res) {
  try {
    const {
      page = 1,
      limit = 20,
      search = '',
      status,
      supplier,
      warehouse,
      dateFrom,
      dateTo,
    } = req.query;

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;

    const filter = {};

    if (status && ['DRAFT', 'ORDERED', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'].includes(status)) {
      filter.status = status;
    }

    if (supplier && mongoose.isValidObjectId(supplier)) {
      filter.supplier = supplier;
    }

    if (warehouse && mongoose.isValidObjectId(warehouse)) {
      filter.warehouse = warehouse;
    }

    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const normalizedSearch = String(search || '').trim();
    if (normalizedSearch) {
      const matchingSuppliers = await Supplier.find({
        $or: [
          { name: { $regex: normalizedSearch, $options: 'i' } },
          { code: { $regex: normalizedSearch, $options: 'i' } },
          { companyName: { $regex: normalizedSearch, $options: 'i' } },
        ],
      }).select('_id').lean();

      const supplierIds = matchingSuppliers.map((item) => item._id);

      filter.$or = [
        { purchaseOrderNumber: { $regex: normalizedSearch, $options: 'i' } },
        ...(supplierIds.length ? [{ supplier: { $in: supplierIds } }] : []),
      ];
    }

    const total = await PurchaseOrder.countDocuments(filter);

    const orders = await PurchaseOrder.find(filter)
      .populate('supplier', 'name code companyName')
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean();

    const orderIds = orders.map((order) => order._id);
    const items = await PurchaseOrderItem.find({ purchaseOrder: { $in: orderIds } })
      .select('purchaseOrder orderedQuantity receivedQuantity')
      .lean();

    const itemMap = new Map();
    for (const item of items) {
      const key = String(item.purchaseOrder);
      if (!itemMap.has(key)) itemMap.set(key, []);
      itemMap.get(key).push(item);
    }

    const summaries = orders.map((order) => {
      const orderItems = itemMap.get(String(order._id)) || [];
      const orderedQuantity = orderItems.reduce((sum, item) => sum + Number(item.orderedQuantity || 0), 0);
      const receivedQuantity = orderItems.reduce((sum, item) => sum + Number(item.receivedQuantity || 0), 0);
      const remainingQuantity = Math.max(0, orderedQuantity - receivedQuantity);

      return {
        ...order,
        itemsCount: orderItems.length,
        receivedProgress: {
          orderedQuantity,
          receivedQuantity,
          remainingQuantity,
        },
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    return res.status(200).json({
      count: summaries.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      orders: summaries,
    });
  } catch (error) {
    console.error('List purchase orders error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createPurchaseOrder(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const {
      supplier,
      warehouse,
      expectedDeliveryDate = null,
      items,
      discountAmount = 0,
      taxAmount = 0,
      shippingAmount = 0,
      notes = '',
      status = 'DRAFT',
    } = req.body;

    if (!supplier || !mongoose.isValidObjectId(supplier)) {
      return res.status(400).json({ message: 'supplier must be a valid Supplier ID' });
    }

    if (!warehouse || !mongoose.isValidObjectId(warehouse)) {
      return res.status(400).json({ message: 'warehouse must be a valid Warehouse ID' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'items must be a non-empty array' });
    }

    if (!['DRAFT', 'ORDERED'].includes(status)) {
      return res.status(400).json({ message: 'status must be DRAFT or ORDERED when creating a purchase order' });
    }

    if (canUseTransactions) {
      await session.startTransaction();
    } else {
      console.warn('createPurchaseOrder: Mongo deployment does not support transactions; running without atomic transaction.');
    }

    const supplierDoc = await withSession(Supplier.findOne({ _id: supplier, status: 'ACTIVE' }), session);
    if (!supplierDoc) {
      throw createHttpError('Supplier was not found or is inactive', 400);
    }

    const warehouseDoc = await withSession(Warehouse.findOne({ _id: warehouse, status: { $ne: 'DELETED' } }), session);
    if (!warehouseDoc) {
      throw createHttpError('Warehouse was not found', 400);
    }

    const userCanAccessWarehouse = await hasWarehouseAccessForUser({
      user: req.user,
      warehouseId: warehouse,
      session,
    });

    if (!userCanAccessWarehouse) {
      throw createHttpError(`You are not authorized to create purchase orders for warehouse ${warehouse}`, 403);
    }

    const normalizedItems = [];

    for (const item of items) {
      if (!item || typeof item !== 'object') {
        throw createHttpError('Each item must be an object', 400);
      }

      if (!item.variant || !mongoose.isValidObjectId(item.variant)) {
        throw createHttpError('Each item.variant must be a valid ProductVariant ID', 400);
      }

      const orderedQuantity = parsePositiveNumber(item.quantity ?? item.orderedQuantity, {
        fieldName: 'quantity',
      });

      const unitCost = parseNonNegativeNumber(item.unitCost, {
        fieldName: 'unitCost',
        required: true,
      });

      const variantDoc = await withSession(
        ProductVariant.findOne({ _id: item.variant, status: { $ne: 'DELETED' } }).select('_id').lean(),
        session
      );

      if (!variantDoc) {
        throw createHttpError(`Variant ${item.variant} was not found`, 400);
      }

      const itemDiscount = parseNonNegativeNumber(item.discountAmount, {
        fieldName: 'discountAmount',
        required: false,
      });

      const itemTax = parseNonNegativeNumber(item.taxAmount, {
        fieldName: 'taxAmount',
        required: false,
      });

      const baseAmount = orderedQuantity * unitCost;
      const itemTotal = Math.max(0, baseAmount - itemDiscount + itemTax);

      normalizedItems.push({
        variant: item.variant,
        orderedQuantity,
        receivedQuantity: 0,
        unitCost,
        discountAmount: itemDiscount,
        taxAmount: itemTax,
        totalAmount: itemTotal,
        notes: String(item.notes || '').trim(),
      });
    }

    const subtotal = normalizedItems.reduce((sum, item) => sum + Number(item.totalAmount || 0), 0);
    const orderDiscount = parseNonNegativeNumber(discountAmount, {
      fieldName: 'discountAmount',
      required: false,
    });
    const orderTax = parseNonNegativeNumber(taxAmount, {
      fieldName: 'taxAmount',
      required: false,
    });
    const orderShipping = parseNonNegativeNumber(shippingAmount, {
      fieldName: 'shippingAmount',
      required: false,
    });

    const totalAmount = Math.max(0, subtotal - orderDiscount + orderTax + orderShipping);

    const purchaseOrderNumber = await generateUniquePurchaseOrderNumber(session);

    const purchaseOrderList = await PurchaseOrder.create([{
      purchaseOrderNumber,
      supplier,
      warehouse,
      status,
      orderedAt: status === 'ORDERED' ? new Date() : null,
      expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null,
      subtotal,
      discountAmount: orderDiscount,
      taxAmount: orderTax,
      shippingAmount: orderShipping,
      totalAmount,
      notes: String(notes || '').trim(),
      createdBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    }], { session });

    const purchaseOrder = Array.isArray(purchaseOrderList) ? purchaseOrderList[0] : purchaseOrderList;

    const itemPayload = normalizedItems.map((item) => ({
      purchaseOrder: purchaseOrder._id,
      ...item,
    }));

    await PurchaseOrderItem.create(itemPayload, { session });

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    const createdItems = await PurchaseOrderItem.find({ purchaseOrder: purchaseOrder._id })
      .populate('variant', 'sku name product')
      .lean();

    return res.status(201).json({
      message: 'Purchase order created successfully',
      purchaseOrder,
      items: createdItems,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Create purchase order error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A purchase order with this number already exists' });
    }

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  } finally {
    await session.endSession();
  }
}

async function getPurchaseOrder(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Purchase order ID must be valid' });
    }

    const order = await PurchaseOrder.findById(id)
      .populate('supplier', 'name code companyName email phone taxNumber')
      .populate('warehouse', 'name code')
      .populate('createdBy', 'firstName lastName email')
      .populate('updatedBy', 'firstName lastName email')
      .lean();

    if (!order) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    const [items, receipts] = await Promise.all([
      PurchaseOrderItem.find({ purchaseOrder: order._id })
        .populate({
          path: 'variant',
          select: 'sku name product',
          populate: {
            path: 'product',
            select: 'name slug',
          },
        })
        .lean(),
      GoodsReceipt.find({ purchaseOrder: order._id })
        .populate('receivedBy', 'firstName lastName email')
        .populate('postedBy', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const receiptIds = receipts.map((receipt) => receipt._id);
    const receiptItems = await GoodsReceiptItem.find({ goodsReceipt: { $in: receiptIds } })
      .populate('variant', 'sku name')
      .lean();

    const receiptItemMap = new Map();
    for (const item of receiptItems) {
      const key = String(item.goodsReceipt);
      if (!receiptItemMap.has(key)) receiptItemMap.set(key, []);
      receiptItemMap.get(key).push(item);
    }

    const mappedItems = items.map((item) => {
      const orderedQuantity = Number(item.orderedQuantity || 0);
      const receivedQuantity = Number(item.receivedQuantity || 0);
      return {
        ...item,
        remainingQuantity: Math.max(0, orderedQuantity - receivedQuantity),
      };
    });

    const orderedQuantityTotal = mappedItems.reduce((sum, item) => sum + Number(item.orderedQuantity || 0), 0);
    const receivedQuantityTotal = mappedItems.reduce((sum, item) => sum + Number(item.receivedQuantity || 0), 0);

    const mappedReceipts = receipts.map((receipt) => {
      const list = receiptItemMap.get(String(receipt._id)) || [];
      const receivedQuantity = list.reduce((sum, item) => sum + Number(item.receivedQuantity || 0), 0);
      return {
        ...receipt,
        items: list,
        receivedQuantity,
      };
    });

    return res.status(200).json({
      purchaseOrder: order,
      items: mappedItems,
      goodsReceipts: mappedReceipts,
      summary: {
        orderedQuantity: orderedQuantityTotal,
        receivedQuantity: receivedQuantityTotal,
        remainingQuantity: Math.max(0, orderedQuantityTotal - receivedQuantityTotal),
      },
    });
  } catch (error) {
    console.error('Get purchase order error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updatePurchaseOrder(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Purchase order ID must be valid' });
    }

    if (canUseTransactions) {
      await session.startTransaction();
    }

    const order = await withSession(PurchaseOrder.findById(id), session);
    if (!order) {
      throw createHttpError('Purchase order not found', 404);
    }

    if (['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'].includes(order.status)) {
      throw createHttpError('This purchase order can no longer be modified', 400);
    }

    const {
      supplier,
      warehouse,
      expectedDeliveryDate,
      discountAmount,
      taxAmount,
      shippingAmount,
      notes,
      items,
    } = req.body;

    if (supplier !== undefined) {
      if (!mongoose.isValidObjectId(supplier)) {
        throw createHttpError('supplier must be a valid Supplier ID', 400);
      }

      const supplierDoc = await withSession(Supplier.findOne({ _id: supplier, status: 'ACTIVE' }), session);
      if (!supplierDoc) {
        throw createHttpError('Supplier was not found or is inactive', 400);
      }

      order.supplier = supplier;
    }

    if (warehouse !== undefined) {
      if (!mongoose.isValidObjectId(warehouse)) {
        throw createHttpError('warehouse must be a valid Warehouse ID', 400);
      }

      const warehouseDoc = await withSession(Warehouse.findOne({ _id: warehouse, status: { $ne: 'DELETED' } }), session);
      if (!warehouseDoc) {
        throw createHttpError('Warehouse was not found', 400);
      }

      const userCanAccessWarehouse = await hasWarehouseAccessForUser({
        user: req.user,
        warehouseId: warehouse,
        session,
      });
      if (!userCanAccessWarehouse) {
        throw createHttpError(`You are not authorized to modify purchase orders for warehouse ${warehouse}`, 403);
      }

      order.warehouse = warehouse;
    }

    if (expectedDeliveryDate !== undefined) {
      order.expectedDeliveryDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : null;
    }

    if (notes !== undefined) {
      order.notes = String(notes || '').trim();
    }

    if (discountAmount !== undefined) {
      order.discountAmount = parseNonNegativeNumber(discountAmount, {
        fieldName: 'discountAmount',
        required: false,
      });
    }

    if (taxAmount !== undefined) {
      order.taxAmount = parseNonNegativeNumber(taxAmount, {
        fieldName: 'taxAmount',
        required: false,
      });
    }

    if (shippingAmount !== undefined) {
      order.shippingAmount = parseNonNegativeNumber(shippingAmount, {
        fieldName: 'shippingAmount',
        required: false,
      });
    }

    if (items !== undefined) {
      if (!Array.isArray(items) || items.length === 0) {
        throw createHttpError('items must be a non-empty array', 400);
      }

      const existingItems = await withSession(PurchaseOrderItem.find({ purchaseOrder: order._id }), session);
      const existingMap = new Map(existingItems.map((item) => [String(item._id), item]));

      const seenIds = new Set();
      let subtotal = 0;

      for (const incoming of items) {
        if (!incoming || typeof incoming !== 'object' || !incoming._id) {
          throw createHttpError('Each item must include an existing _id when updating a purchase order', 400);
        }

        const item = existingMap.get(String(incoming._id));
        if (!item) {
          throw createHttpError(`Purchase order item ${incoming._id} was not found`, 400);
        }

        seenIds.add(String(item._id));

        const orderedQuantity = parsePositiveNumber(incoming.quantity ?? incoming.orderedQuantity ?? item.orderedQuantity, {
          fieldName: 'quantity',
        });

        if (orderedQuantity < Number(item.receivedQuantity || 0)) {
          throw createHttpError(`orderedQuantity cannot be lower than already received quantity for item ${item._id}`, 400);
        }

        const unitCost = parseNonNegativeNumber(incoming.unitCost ?? item.unitCost, {
          fieldName: 'unitCost',
          required: true,
        });

        const itemDiscount = parseNonNegativeNumber(incoming.discountAmount ?? item.discountAmount, {
          fieldName: 'discountAmount',
          required: false,
        });

        const itemTax = parseNonNegativeNumber(incoming.taxAmount ?? item.taxAmount, {
          fieldName: 'taxAmount',
          required: false,
        });

        const totalAmount = Math.max(0, orderedQuantity * unitCost - itemDiscount + itemTax);

        item.orderedQuantity = orderedQuantity;
        item.unitCost = unitCost;
        item.discountAmount = itemDiscount;
        item.taxAmount = itemTax;
        item.totalAmount = totalAmount;
        if (incoming.notes !== undefined) {
          item.notes = String(incoming.notes || '').trim();
        }

        await item.save({ session });
        subtotal += totalAmount;
      }

      if (seenIds.size !== existingItems.length) {
        throw createHttpError('All purchase order items must be included when updating items', 400);
      }

      order.subtotal = subtotal;
    }

    const subtotalValue = Number(order.subtotal || 0);
    order.totalAmount = Math.max(
      0,
      subtotalValue
      - Number(order.discountAmount || 0)
      + Number(order.taxAmount || 0)
      + Number(order.shippingAmount || 0)
    );

    order.updatedBy = req.user?._id || null;
    await order.save({ session });

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    const updatedItems = await PurchaseOrderItem.find({ purchaseOrder: order._id })
      .populate('variant', 'sku name product')
      .lean();

    return res.status(200).json({
      message: 'Purchase order updated successfully',
      purchaseOrder: order,
      items: updatedItems,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Update purchase order error:', error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  } finally {
    await session.endSession();
  }
}

async function placePurchaseOrder(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Purchase order ID must be valid' });
    }

    const order = await PurchaseOrder.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    if (order.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Cancelled purchase orders cannot be placed' });
    }

    if (order.status === 'RECEIVED' || order.status === 'PARTIALLY_RECEIVED') {
      return res.status(400).json({ message: 'This purchase order has already been received and cannot be placed again' });
    }

    order.status = 'ORDERED';
    order.orderedAt = order.orderedAt || new Date();
    order.updatedBy = req.user?._id || null;
    await order.save();

    return res.status(200).json({
      message: 'Purchase order placed successfully',
      purchaseOrder: order,
    });
  } catch (error) {
    console.error('Place purchase order error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function cancelPurchaseOrder(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Purchase order ID must be valid' });
    }

    const order = await PurchaseOrder.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Purchase order not found' });
    }

    if (order.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Purchase order is already cancelled' });
    }

    if (order.status === 'RECEIVED') {
      return res.status(400).json({ message: 'Fully received purchase orders cannot be cancelled' });
    }

    order.status = 'CANCELLED';
    order.cancelledAt = new Date();
    order.cancelledBy = req.user?._id || null;
    order.updatedBy = req.user?._id || null;
    await order.save();

    return res.status(200).json({
      message: 'Purchase order cancelled successfully',
      purchaseOrder: order,
    });
  } catch (error) {
    console.error('Cancel purchase order error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listGoodsReceipts(req, res) {
  try {
    const {
      page = 1,
      limit = 20,
      purchaseOrder,
      supplier,
      warehouse,
      status,
      dateFrom,
      dateTo,
    } = req.query;

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;

    const filter = {};

    if (purchaseOrder && mongoose.isValidObjectId(purchaseOrder)) {
      filter.purchaseOrder = purchaseOrder;
    }

    if (supplier && mongoose.isValidObjectId(supplier)) {
      filter.supplier = supplier;
    }

    if (warehouse && mongoose.isValidObjectId(warehouse)) {
      filter.warehouse = warehouse;
    }

    if (status && ['DRAFT', 'POSTED', 'CANCELLED'].includes(status)) {
      filter.status = status;
    }

    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const total = await GoodsReceipt.countDocuments(filter);

    const receipts = await GoodsReceipt.find(filter)
      .populate('purchaseOrder', 'purchaseOrderNumber status')
      .populate('supplier', 'name code companyName')
      .populate('warehouse', 'name code')
      .populate('receivedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean();

    const receiptIds = receipts.map((receipt) => receipt._id);
    const receiptItems = await GoodsReceiptItem.find({ goodsReceipt: { $in: receiptIds } })
      .select('goodsReceipt receivedQuantity')
      .lean();

    const quantityMap = new Map();
    for (const item of receiptItems) {
      const key = String(item.goodsReceipt);
      quantityMap.set(key, (quantityMap.get(key) || 0) + Number(item.receivedQuantity || 0));
    }

    const mapped = receipts.map((receipt) => ({
      ...receipt,
      receivedQuantity: quantityMap.get(String(receipt._id)) || 0,
    }));

    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    return res.status(200).json({
      count: mapped.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      goodsReceipts: mapped,
    });
  } catch (error) {
    console.error('List goods receipts error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createGoodsReceipt(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const {
      purchaseOrder,
      receivedAt = null,
      items,
      notes = '',
      idempotencyKey = null,
      metadata = {},
    } = req.body;

    if (!purchaseOrder || !mongoose.isValidObjectId(purchaseOrder)) {
      return res.status(400).json({ message: 'purchaseOrder must be a valid PurchaseOrder ID' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'items must be a non-empty array' });
    }

    if (idempotencyKey && typeof idempotencyKey !== 'string') {
      return res.status(400).json({ message: 'idempotencyKey must be a string when provided' });
    }

    if (canUseTransactions) {
      await session.startTransaction();
    }

    const order = await withSession(PurchaseOrder.findById(purchaseOrder), session);
    if (!order) {
      throw createHttpError('Purchase order not found', 404);
    }

    if (order.status === 'CANCELLED') {
      throw createHttpError('Cannot receive stock for a cancelled purchase order', 400);
    }

    if (order.status === 'RECEIVED') {
      throw createHttpError('This purchase order is already fully received', 400);
    }

    if (!['ORDERED', 'PARTIALLY_RECEIVED'].includes(order.status)) {
      throw createHttpError('Goods receipts can only be created for ORDERED or PARTIALLY_RECEIVED purchase orders', 400);
    }

    const userCanAccessWarehouse = await hasWarehouseAccessForUser({
      user: req.user,
      warehouseId: order.warehouse,
      session,
    });

    if (!userCanAccessWarehouse) {
      throw createHttpError(`You are not authorized to receive stock into warehouse ${order.warehouse}`, 403);
    }

    if (idempotencyKey) {
      const existingReceipt = await withSession(
        GoodsReceipt.findOne({ purchaseOrder: order._id, idempotencyKey }).lean(),
        session
      );

      if (existingReceipt) {
        if (session.inTransaction()) {
          await session.commitTransaction();
        }

        return res.status(200).json({
          message: 'Goods receipt already exists for this idempotency key',
          goodsReceipt: existingReceipt,
        });
      }
    }

    const orderItems = await withSession(PurchaseOrderItem.find({ purchaseOrder: order._id }), session);
    const orderItemMap = new Map(orderItems.map((item) => [String(item._id), item]));

    const preparedItems = [];

    for (const item of items) {
      if (!item || typeof item !== 'object') {
        throw createHttpError('Each receipt item must be an object', 400);
      }

      if (!item.purchaseOrderItem || !mongoose.isValidObjectId(item.purchaseOrderItem)) {
        throw createHttpError('Each receipt item requires a valid purchaseOrderItem ID', 400);
      }

      const poItem = orderItemMap.get(String(item.purchaseOrderItem));
      if (!poItem) {
        throw createHttpError(`Purchase order item ${item.purchaseOrderItem} was not found for this purchase order`, 400);
      }

      const receivedQuantity = parsePositiveNumber(item.receivedQuantity, {
        fieldName: 'receivedQuantity',
      });

      const remaining = Number(poItem.orderedQuantity || 0) - Number(poItem.receivedQuantity || 0);
      if (receivedQuantity > remaining) {
        throw createHttpError(
          `Cannot receive ${receivedQuantity} units for item ${poItem._id}. Only ${remaining} units remain.`,
          400
        );
      }

      preparedItems.push({
        purchaseOrderItem: poItem,
        receivedQuantity,
        unitCost: Number(item.unitCost ?? poItem.unitCost ?? 0),
        notes: String(item.notes || '').trim(),
      });
    }

    const receiptNumber = await generateUniqueReceiptNumber(session);

    const receiptList = await GoodsReceipt.create([{
      receiptNumber,
      purchaseOrder: order._id,
      supplier: order.supplier,
      warehouse: order.warehouse,
      status: 'DRAFT',
      receivedAt: receivedAt ? new Date(receivedAt) : null,
      receivedBy: req.user?._id || null,
      notes: String(notes || '').trim(),
      metadata: metadata || {},
      idempotencyKey: idempotencyKey || null,
    }], { session });

    const goodsReceipt = Array.isArray(receiptList) ? receiptList[0] : receiptList;

    const goodsReceiptItemsPayload = preparedItems.map((item) => ({
      goodsReceipt: goodsReceipt._id,
      purchaseOrderItem: item.purchaseOrderItem._id,
      variant: item.purchaseOrderItem.variant,
      receivedQuantity: item.receivedQuantity,
      unitCost: parseNonNegativeNumber(item.unitCost, { fieldName: 'unitCost', required: true }),
      notes: item.notes,
    }));

    const createdItems = await GoodsReceiptItem.create(goodsReceiptItemsPayload, { session });

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    return res.status(201).json({
      message: 'Goods receipt created successfully',
      goodsReceipt,
      items: createdItems,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Create goods receipt error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'Duplicate goods receipt identifier' });
    }

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  } finally {
    await session.endSession();
  }
}

async function getGoodsReceipt(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Goods receipt ID must be valid' });
    }

    const receipt = await GoodsReceipt.findById(id)
      .populate('purchaseOrder', 'purchaseOrderNumber status')
      .populate('supplier', 'name code companyName email phone')
      .populate('warehouse', 'name code')
      .populate('receivedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .lean();

    if (!receipt) {
      return res.status(404).json({ message: 'Goods receipt not found' });
    }

    const items = await GoodsReceiptItem.find({ goodsReceipt: receipt._id })
      .populate({
        path: 'purchaseOrderItem',
        select: 'orderedQuantity receivedQuantity unitCost totalAmount',
      })
      .populate({
        path: 'variant',
        select: 'sku name product',
        populate: {
          path: 'product',
          select: 'name slug',
        },
      })
      .lean();

    const receivedQuantityTotal = items.reduce((sum, item) => sum + Number(item.receivedQuantity || 0), 0);

    return res.status(200).json({
      goodsReceipt: receipt,
      items,
      summary: {
        receivedQuantity: receivedQuantityTotal,
      },
    });
  } catch (error) {
    console.error('Get goods receipt error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function postGoodsReceipt(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Goods receipt ID must be valid' });
    }

    if (canUseTransactions) {
      await session.startTransaction();
    }

    const goodsReceipt = await withSession(GoodsReceipt.findById(id), session);
    if (!goodsReceipt) {
      throw createHttpError('Goods receipt not found', 404);
    }

    if (goodsReceipt.status === 'CANCELLED') {
      throw createHttpError('Cancelled goods receipt cannot be posted', 400);
    }

    if (goodsReceipt.status === 'POSTED') {
      if (session.inTransaction()) {
        await session.commitTransaction();
      }

      const existing = await GoodsReceipt.findById(id).lean();
      return res.status(200).json({
        message: 'Goods receipt is already posted',
        goodsReceipt: existing,
      });
    }

    const purchaseOrder = await withSession(PurchaseOrder.findById(goodsReceipt.purchaseOrder), session);
    if (!purchaseOrder) {
      throw createHttpError('Purchase order linked to this goods receipt was not found', 404);
    }

    if (purchaseOrder.status === 'CANCELLED') {
      throw createHttpError('Cannot post receipt for a cancelled purchase order', 400);
    }

    if (purchaseOrder.status === 'RECEIVED') {
      throw createHttpError('Cannot post receipt for a fully received purchase order', 400);
    }

    if (!['ORDERED', 'PARTIALLY_RECEIVED'].includes(purchaseOrder.status)) {
      throw createHttpError('Only ORDERED or PARTIALLY_RECEIVED purchase orders can receive stock', 400);
    }

    const userCanAccessWarehouse = await hasWarehouseAccessForUser({
      user: req.user,
      warehouseId: purchaseOrder.warehouse,
      session,
    });

    if (!userCanAccessWarehouse) {
      throw createHttpError(`You are not authorized to receive stock into warehouse ${purchaseOrder.warehouse}`, 403);
    }

    const receiptItems = await withSession(GoodsReceiptItem.find({ goodsReceipt: goodsReceipt._id }), session);
    if (!receiptItems.length) {
      throw createHttpError('Cannot post an empty goods receipt', 400);
    }

    const purchaseOrderItems = await withSession(
      PurchaseOrderItem.find({ purchaseOrder: purchaseOrder._id }),
      session
    );

    const purchaseOrderItemMap = new Map(purchaseOrderItems.map((item) => [String(item._id), item]));

    const inventoryResults = [];

    for (const receiptItem of receiptItems) {
      const poItem = purchaseOrderItemMap.get(String(receiptItem.purchaseOrderItem));
      if (!poItem) {
        throw createHttpError(`Purchase order item ${receiptItem.purchaseOrderItem} is missing`, 400);
      }

      const remainingQuantity = Number(poItem.orderedQuantity || 0) - Number(poItem.receivedQuantity || 0);
      const itemReceivedQuantity = Number(receiptItem.receivedQuantity || 0);

      if (itemReceivedQuantity <= 0) {
        throw createHttpError('Received quantity must be greater than zero for each receipt item', 400);
      }

      if (itemReceivedQuantity > remainingQuantity) {
        throw createHttpError(
          `Cannot receive ${itemReceivedQuantity} units for item ${poItem._id}. Only ${remainingQuantity} units remain.`,
          400
        );
      }

      poItem.receivedQuantity = Number(poItem.receivedQuantity || 0) + itemReceivedQuantity;
      await poItem.save({ session });

      const receiveResult = await inventoryService.receiveStock({
        variant: receiptItem.variant,
        warehouse: purchaseOrder.warehouse,
        quantity: itemReceivedQuantity,
        unitCost: Number(receiptItem.unitCost || 0),
        reason: `Goods received against ${purchaseOrder.purchaseOrderNumber}`,
        referenceType: 'GOODS_RECEIPT',
        referenceId: goodsReceipt._id,
        performedBy: req.user._id,
        notes: receiptItem.notes || goodsReceipt.notes || '',
        metadata: {
          source: 'purchase_goods_receipt',
          purchaseOrderId: purchaseOrder._id.toString(),
          purchaseOrderItemId: poItem._id.toString(),
          goodsReceiptId: goodsReceipt._id.toString(),
        },
        transactionType: 'PURCHASE',
        session,
      });

      inventoryResults.push(receiveResult);
    }

    const refreshedItems = await withSession(
      PurchaseOrderItem.find({ purchaseOrder: purchaseOrder._id }),
      session
    );

    const orderedTotal = refreshedItems.reduce((sum, item) => sum + Number(item.orderedQuantity || 0), 0);
    const receivedTotal = refreshedItems.reduce((sum, item) => sum + Number(item.receivedQuantity || 0), 0);

    purchaseOrder.status = normalizePOStatus(orderedTotal, receivedTotal, purchaseOrder.status);
    purchaseOrder.updatedBy = req.user?._id || null;
    await purchaseOrder.save({ session });

    goodsReceipt.status = 'POSTED';
    goodsReceipt.postedAt = new Date();
    goodsReceipt.postedBy = req.user?._id || null;
    goodsReceipt.receivedBy = goodsReceipt.receivedBy || req.user?._id || null;
    goodsReceipt.receivedAt = goodsReceipt.receivedAt || new Date();
    await goodsReceipt.save({ session });

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    const postedReceipt = await GoodsReceipt.findById(goodsReceipt._id)
      .populate('purchaseOrder', 'purchaseOrderNumber status')
      .populate('supplier', 'name code companyName')
      .populate('warehouse', 'name code')
      .populate('postedBy', 'firstName lastName email')
      .lean();

    return res.status(200).json({
      message: 'Goods receipt posted successfully',
      goodsReceipt: postedReceipt,
      inventory: inventoryResults.map((entry) => ({
        transaction: entry.transaction,
        balance: entry.balance,
      })),
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Post goods receipt error:', error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  } finally {
    await session.endSession();
  }
}

async function cancelGoodsReceipt(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Goods receipt ID must be valid' });
    }

    const goodsReceipt = await GoodsReceipt.findById(id);
    if (!goodsReceipt) {
      return res.status(404).json({ message: 'Goods receipt not found' });
    }

    if (goodsReceipt.status === 'POSTED') {
      return res.status(400).json({ message: 'Posted goods receipt cannot be cancelled' });
    }

    if (goodsReceipt.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Goods receipt is already cancelled' });
    }

    goodsReceipt.status = 'CANCELLED';
    goodsReceipt.postedBy = req.user?._id || null;
    goodsReceipt.postedAt = new Date();
    await goodsReceipt.save();

    return res.status(200).json({
      message: 'Goods receipt cancelled successfully',
      goodsReceipt,
    });
  } catch (error) {
    console.error('Cancel goods receipt error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listPurchaseOrders,
  createPurchaseOrder,
  getPurchaseOrder,
  updatePurchaseOrder,
  placePurchaseOrder,
  cancelPurchaseOrder,
  listGoodsReceipts,
  createGoodsReceipt,
  getGoodsReceipt,
  postGoodsReceipt,
  cancelGoodsReceipt,
};
