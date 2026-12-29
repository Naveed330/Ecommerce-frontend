const mongoose = require('mongoose');

const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const InventoryTransaction = require('../models/InventoryTransaction');
const StockReservation = require('../models/StockReservation');
const StockAdjustment = require('../models/StockAdjustment');
const StockCount = require('../models/StockCount');
const StockTransfer = require('../models/StockTransfer');

async function getOrCreateInventoryBalance({ product, variant, warehouse, defaultData = {}, session = null }) {
  if (!mongoose.isValidObjectId(product) || !mongoose.isValidObjectId(variant) || !mongoose.isValidObjectId(warehouse)) {
    throw new Error('product, variant, and warehouse must be valid ObjectIds');
  }

  let balance = await InventoryBalance.findOne({ product, variant, warehouse }).session(session).lean();

  if (!balance) {
    const created = await InventoryBalance.create(
      [{
        product,
        variant,
        warehouse,
        quantity: 0,
        reservedQuantity: 0,
        availableQuantity: 0,
        reorderLevel: 0,
        safetyStock: 0,
        lowStockThreshold: 0,
        status: 'ACTIVE',
        isBlocked: false,
        ...defaultData,
      }],
      { session }
    );

    balance = created[0];
  }

  return balance;
}

async function writeTransaction({
  variant,
  warehouse,
  product,
  type,
  quantity,
  unitCost = 0,
  reason = '',
  referenceType = null,
  referenceId = null,
  performedBy,
  notes = '',
  metadata = {},
  session = null,
}) {
  if (!mongoose.isValidObjectId(variant) || !mongoose.isValidObjectId(warehouse) || !mongoose.isValidObjectId(performedBy)) {
    throw new Error('variant, warehouse, and performedBy must be valid ObjectIds');
  }

  if (!type || typeof quantity !== 'number' || Number.isNaN(quantity)) {
    throw new Error('type and numeric quantity are required');
  }

  const variantDoc = await ProductVariant.findById(variant).session(session).lean();
  if (!variantDoc) {
    throw new Error('Variant not found');
  }

  const balance = await getOrCreateInventoryBalance({
    product: product || variantDoc.product,
    variant,
    warehouse,
    session,
  });

  const previousQuantity = Number(balance.quantity || 0);
  const previousReserved = Number(balance.reservedQuantity || 0);
  const previousAvailable = Number(balance.availableQuantity || 0);

  const nextQuantity = Math.max(0, previousQuantity + quantity);
  const nextReserved = previousReserved;
  const nextAvailable = Math.max(0, nextQuantity - nextReserved);

  const tx = await InventoryTransaction.create([{
    variant,
    warehouse,
    type,
    quantity,
    unitCost: Number(unitCost) || 0,
    totalCost: Number(unitCost || 0) * Math.abs(quantity),
    quantityBefore: previousQuantity,
    quantityAfter: nextQuantity,
    balanceBefore: previousQuantity,
    balanceAfter: nextQuantity,
    referenceType,
    referenceId,
    reason: reason || '',
    performedBy,
    notes: notes || '',
    metadata,
  }], { session });

  const updatedBalance = await InventoryBalance.findOneAndUpdate(
    { product: product || variantDoc.product, variant, warehouse },
    {
      $set: {
        product: product || variantDoc.product,
        variant,
        warehouse,
        quantity: nextQuantity,
        reservedQuantity: nextReserved,
        availableQuantity: nextAvailable,
        lastTransactionAt: new Date(),
        status: 'ACTIVE',
        isBlocked: false,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      session,
    }
  );

  return {
    transaction: Array.isArray(tx) ? tx[0] : tx,
    balance: updatedBalance,
    previousQuantity,
    previousReserved,
    previousAvailable,
    nextQuantity,
    nextReserved,
    nextAvailable,
  };
}

async function initializeOpeningBalance({
  variant,
  warehouse,
  product,
  quantity,
  unitCost = 0,
  reason = 'Opening balance',
  referenceType = 'PRODUCT_SETUP',
  referenceId = null,
  performedBy,
  notes = '',
  metadata = {},
  reservedQuantity = 0,
  session = null,
}) {
  if (typeof quantity !== 'number' || Number.isNaN(quantity) || quantity < 0) {
    throw new Error('quantity must be a non-negative number');
  }

  const balance = await getOrCreateInventoryBalance({ product, variant, warehouse, session });
  const quantityBefore = Number(balance.quantity || 0);
  const nextQuantity = Number(quantity);
  const nextReserved = Number(reservedQuantity || 0);

  const updatedBalance = await InventoryBalance.findOneAndUpdate(
    { product, variant, warehouse },
    {
      $set: {
        quantity: nextQuantity,
        reservedQuantity: nextReserved,
        availableQuantity: Math.max(0, nextQuantity - nextReserved),
        lastTransactionAt: new Date(),
      },
    },
    { new: true, runValidators: true, session }
  );

  const transaction = await InventoryTransaction.create([{
    variant,
    warehouse,
    type: 'OPENING_BALANCE',
    quantity: nextQuantity,
    unitCost: Number(unitCost) || 0,
    totalCost: Number(unitCost || 0) * nextQuantity,
    quantityBefore,
    quantityAfter: nextQuantity,
    balanceBefore: quantityBefore,
    balanceAfter: nextQuantity,
    referenceType,
    referenceId,
    reason,
    performedBy,
    notes,
    metadata,
  }], { session });

  return {
    balance: updatedBalance,
    transaction: Array.isArray(transaction) ? transaction[0] : transaction,
  };
}

async function receiveStock({
  variant,
  warehouse,
  product,
  quantity,
  unitCost = 0,
  reason = 'Purchase receipt',
  referenceType = 'GOODS_RECEIPT',
  referenceId = null,
  performedBy,
  notes = '',
  metadata = {},
  transactionType = 'PURCHASE',
  session = null,
}) {
  if (typeof quantity !== 'number' || Number.isNaN(quantity) || quantity <= 0) {
    throw new Error('quantity must be a positive number');
  }

  const balanceBefore = await getOrCreateInventoryBalance({ product, variant, warehouse, session });
  const quantityBefore = Number(balanceBefore.quantity || 0);

  const updated = await InventoryBalance.findOneAndUpdate(
    { product, variant, warehouse },
    {
      $inc: { quantity: quantity },
      $set: { availableQuantity: Number(quantityBefore + quantity) - Number(balanceBefore.reservedQuantity || 0), lastTransactionAt: new Date() },
    },
    { new: true, upsert: true, runValidators: true, session }
  );

  const transaction = await InventoryTransaction.create([{ 
    variant,
    warehouse,
    type: transactionType,
    quantity,
    unitCost: Number(unitCost) || 0,
    totalCost: Number(unitCost || 0) * quantity,
    quantityBefore,
    quantityAfter: quantityBefore + quantity,
    balanceBefore: quantityBefore,
    balanceAfter: quantityBefore + quantity,
    referenceType,
    referenceId,
    reason,
    performedBy,
    notes,
    metadata,
  }], { session });

  return {
    transaction: Array.isArray(transaction) ? transaction[0] : transaction,
    balance: updated,
  };
}

async function issueStock({
  variant,
  warehouse,
  product,
  quantity,
  unitCost = 0,
  reason = 'Stock issue',
  referenceType = 'ORDER',
  referenceId = null,
  performedBy,
  notes = '',
  metadata = {},
  session = null,
}) {
  if (typeof quantity !== 'number' || Number.isNaN(quantity) || quantity <= 0) {
    throw new Error('quantity must be a positive number');
  }

  const balance = await InventoryBalance.findOne({ product, variant, warehouse }).session(session);
  if (!balance) {
    throw new Error('Inventory balance not found');
  }

  const available = Number(balance.availableQuantity || 0);
  if (quantity > available) {
    throw new Error('Insufficient available stock for issue');
  }

  const quantityBefore = Number(balance.quantity || 0);
  const nextQuantity = quantityBefore - quantity;

  const updated = await InventoryBalance.findOneAndUpdate(
    { product, variant, warehouse },
    {
      $set: {
        quantity: nextQuantity,
        availableQuantity: Math.max(0, nextQuantity - Number(balance.reservedQuantity || 0)),
        lastTransactionAt: new Date(),
      },
    },
    { new: true, runValidators: true, session }
  );

  const transaction = await InventoryTransaction.create([{
    variant,
    warehouse,
    type: 'SALE',
    quantity: -Math.abs(quantity),
    unitCost: Number(unitCost) || 0,
    totalCost: Number(unitCost || 0) * quantity,
    quantityBefore,
    quantityAfter: nextQuantity,
    balanceBefore: quantityBefore,
    balanceAfter: nextQuantity,
    referenceType,
    referenceId,
    reason,
    performedBy,
    notes,
    metadata,
  }], { session });

  return {
    transaction: Array.isArray(transaction) ? transaction[0] : transaction,
    balance: updated,
  };
}

async function reserveStock({
  variant,
  warehouse,
  product,
  quantity,
  referenceType,
  referenceId = null,
  reservedBy,
  reservedByCustomer = null,
  notes = '',
  metadata = {},
  session = null,
}) {
  if (!referenceType || !['SALES_ORDER', 'POS_ORDER', 'DELIVERY'].includes(referenceType)) {
    throw new Error('referenceType must be SALES_ORDER, POS_ORDER, or DELIVERY');
  }

  if (!referenceId || !mongoose.isValidObjectId(referenceId)) {
    throw new Error('referenceId is required and must be a valid ObjectId');
  }

  if (typeof quantity !== 'number' || Number.isNaN(quantity) || quantity <= 0) {
    throw new Error('quantity must be a positive number');
  }

  if (!reservedBy && !reservedByCustomer) {
    throw new Error('reservedBy or reservedByCustomer is required');
  }

  if (reservedBy && !mongoose.isValidObjectId(reservedBy)) {
    throw new Error('reservedBy must be a valid ObjectId');
  }

  if (reservedByCustomer && !mongoose.isValidObjectId(reservedByCustomer)) {
    throw new Error('reservedByCustomer must be a valid ObjectId');
  }

  const updatedBalance = await InventoryBalance.findOneAndUpdate(
    {
      product,
      variant,
      warehouse,
      availableQuantity: { $gte: quantity },
      status: 'ACTIVE',
      isBlocked: false,
    },
    {
      $inc: {
        reservedQuantity: quantity,
        availableQuantity: -quantity,
      },
      $set: { lastTransactionAt: new Date() },
    },
    { new: true, runValidators: true, session }
  );

  if (!updatedBalance) {
    throw new Error('Insufficient available stock to reserve');
  }

  const reservation = await StockReservation.create([{
    product,
    variant,
    warehouse,
    quantity: Number(updatedBalance.quantity || 0),
    reservedQuantity: Number(updatedBalance.reservedQuantity || 0),
    availableQuantity: Number(updatedBalance.availableQuantity || 0),
    referenceType,
    referenceId,
    status: 'ACTIVE',
    reservedBy: reservedBy || null,
    reservedByCustomer: reservedByCustomer || null,
    notes,
    metadata,
  }], { session });

  return {
    reservation: Array.isArray(reservation) ? reservation[0] : reservation,
    balance: updatedBalance,
  };
}

async function releaseReservation({ reservationId, quantity = null, releasedBy, notes = '', session = null }) {
  if (!mongoose.isValidObjectId(reservationId)) {
    throw new Error('reservationId must be valid');
  }

  const reservation = await StockReservation.findById(reservationId).session(session);
  if (!reservation) {
    throw new Error('Stock reservation not found');
  }

  if (reservation.status === 'RELEASED' || reservation.status === 'FULFILLED' || reservation.status === 'CANCELLED') {
    throw new Error('Reservation cannot be released in its current status');
  }

  const releaseQty = quantity === null || quantity === undefined ? reservation.reservedQuantity : Number(quantity);
  if (releaseQty <= 0) {
    throw new Error('quantity must be greater than zero');
  }

  if (releaseQty > reservation.reservedQuantity) {
    throw new Error('Release quantity exceeds reserved quantity');
  }

  const nextReserved = reservation.reservedQuantity - releaseQty;
  const nextAvailable = Math.max(0, Number(reservation.quantity || 0) - nextReserved);

  reservation.reservedQuantity = nextReserved;
  reservation.availableQuantity = nextAvailable;
  reservation.status = 'RELEASED';
  reservation.releasedAt = new Date();
  reservation.notes = notes || reservation.notes;
  await reservation.save({ session });

  const balance = await InventoryBalance.findOne({ product: reservation.product, variant: reservation.variant, warehouse: reservation.warehouse }).session(session);
  if (balance) {
    await InventoryBalance.findOneAndUpdate(
      { _id: balance._id },
      {
        $inc: { reservedQuantity: -releaseQty },
        $set: { availableQuantity: Math.max(0, Number(balance.quantity || 0) - (Number(balance.reservedQuantity || 0) - releaseQty)), lastTransactionAt: new Date() },
      },
      { new: true, runValidators: true, session }
    );
  }

  return { reservation };
}

async function fulfillReservation({ reservationId, quantity, performedBy, notes = '', session = null }) {
  if (!mongoose.isValidObjectId(reservationId)) {
    throw new Error('reservationId must be valid');
  }

  const reservation = await StockReservation.findById(reservationId).session(session);
  if (!reservation) {
    throw new Error('Stock reservation not found');
  }

  if (reservation.status === 'FULFILLED' || reservation.status === 'RELEASED' || reservation.status === 'CANCELLED') {
    throw new Error('Reservation cannot be fulfilled in its current status');
  }

  const releaseQty = quantity === undefined || quantity === null ? reservation.reservedQuantity : Number(quantity);
  if (releaseQty <= 0) {
    throw new Error('quantity must be greater than zero');
  }

  if (releaseQty > reservation.reservedQuantity) {
    throw new Error('Fulfillment quantity exceeds reserved quantity');
  }

  const balance = await InventoryBalance.findOne({ product: reservation.product, variant: reservation.variant, warehouse: reservation.warehouse }).session(session);
  if (!balance) {
    throw new Error('Inventory balance not found');
  }

  const nextQuantity = Number(balance.quantity || 0) - releaseQty;
  const nextReserved = Number(balance.reservedQuantity || 0) - releaseQty;

  const updatedBalance = await InventoryBalance.findOneAndUpdate(
    { _id: balance._id },
    {
      $set: {
        quantity: Math.max(0, nextQuantity),
        reservedQuantity: Math.max(0, nextReserved),
        availableQuantity: Math.max(0, Math.max(0, nextQuantity) - Math.max(0, nextReserved)),
        lastTransactionAt: new Date(),
      },
    },
    { new: true, runValidators: true, session }
  );

  const tx = await InventoryTransaction.create([{
    variant: reservation.variant,
    warehouse: reservation.warehouse,
    type: 'SALE',
    quantity: -Math.abs(releaseQty),
    unitCost: 0,
    totalCost: 0,
    quantityBefore: Number(balance.quantity || 0),
    quantityAfter: Math.max(0, nextQuantity),
    balanceBefore: Number(balance.quantity || 0),
    balanceAfter: Math.max(0, nextQuantity),
    referenceType: reservation.referenceType,
    referenceId: reservation.referenceId,
    reason: 'Reservation fulfillment',
    performedBy,
    notes: notes || '',
    metadata: { reservationId: reservation._id.toString() },
  }], { session });

  reservation.reservedQuantity = Math.max(0, reservation.reservedQuantity - releaseQty);
  reservation.availableQuantity = Math.max(0, Number(reservation.quantity || 0) - reservation.reservedQuantity);
  reservation.status = 'FULFILLED';
  reservation.fulfilledAt = new Date();
  reservation.notes = notes || reservation.notes;
  await reservation.save({ session });

  return {
    transaction: Array.isArray(tx) ? tx[0] : tx,
    balance: updatedBalance,
    reservation,
  };
}

async function transferStock({
  fromWarehouse,
  toWarehouse,
  items,
  requestedBy,
  notes = '',
  metadata = {},
  session = null,
}) {
  if (!mongoose.isValidObjectId(fromWarehouse) || !mongoose.isValidObjectId(toWarehouse)) {
    throw new Error('fromWarehouse and toWarehouse must be valid ObjectIds');
  }

  if (String(fromWarehouse) === String(toWarehouse)) {
    throw new Error('fromWarehouse and toWarehouse must be different');
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('items must contain at least one transfer item');
  }

  const transferNumber = `TR-${Date.now()}`;
  const transfer = await StockTransfer.create([{ 
    transferNumber,
    fromWarehouse,
    toWarehouse,
    items,
    status: 'PENDING',
    requestedBy,
    requestedAt: new Date(),
    notes,
    metadata,
  }], { session });

  const createdTransfer = Array.isArray(transfer) ? transfer[0] : transfer;

  for (const item of items) {
    const { variant, quantity } = item;
    if (!mongoose.isValidObjectId(variant) || typeof quantity !== 'number' || quantity <= 0) {
      throw new Error('Each transfer item must include a valid variant and positive quantity');
    }

    const sourceBalance = await InventoryBalance.findOne({ variant, warehouse: fromWarehouse }).session(session);
    if (!sourceBalance) {
      throw new Error(`No inventory balance found for variant ${variant} in source warehouse`);
    }

    if (Number(sourceBalance.availableQuantity || 0) < quantity) {
      throw new Error(`Insufficient stock to transfer variant ${variant}`);
    }

    const destinationBalance = await InventoryBalance.findOne({ variant, warehouse: toWarehouse }).session(session);

    const sourceAfter = Number(sourceBalance.quantity || 0) - quantity;
    const destinationAfter = Number(destinationBalance?.quantity || 0) + quantity;

    await InventoryBalance.findOneAndUpdate(
      { variant, warehouse: fromWarehouse },
      { $set: { quantity: sourceAfter, availableQuantity: Math.max(0, sourceAfter - Number(sourceBalance.reservedQuantity || 0)), lastTransactionAt: new Date() } },
      { new: true, runValidators: true, session }
    );

    await InventoryBalance.findOneAndUpdate(
      { variant, warehouse: toWarehouse },
      { $set: { quantity: destinationAfter, availableQuantity: Math.max(0, destinationAfter - Number(destinationBalance?.reservedQuantity || 0)), lastTransactionAt: new Date() } },
      { upsert: true, new: true, runValidators: true, session }
    );

    await InventoryTransaction.create([{ 
      variant,
      warehouse: fromWarehouse,
      type: 'TRANSFER_OUT',
      quantity: -Math.abs(quantity),
      unitCost: 0,
      totalCost: 0,
      quantityBefore: Number(sourceBalance.quantity || 0),
      quantityAfter: sourceAfter,
      balanceBefore: Number(sourceBalance.quantity || 0),
      balanceAfter: sourceAfter,
      referenceType: 'STOCK_TRANSFER',
      referenceId: createdTransfer._id,
      reason: 'Stock transfer out',
      performedBy: requestedBy,
      notes,
      metadata: { ...metadata, transferId: createdTransfer._id.toString() },
    }, { session }]);

    await InventoryTransaction.create([{ 
      variant,
      warehouse: toWarehouse,
      type: 'TRANSFER_IN',
      quantity: Math.abs(quantity),
      unitCost: 0,
      totalCost: 0,
      quantityBefore: Number(destinationBalance?.quantity || 0),
      quantityAfter: destinationAfter,
      balanceBefore: Number(destinationBalance?.quantity || 0),
      balanceAfter: destinationAfter,
      referenceType: 'STOCK_TRANSFER',
      referenceId: createdTransfer._id,
      reason: 'Stock transfer in',
      performedBy: requestedBy,
      notes,
      metadata: { ...metadata, transferId: createdTransfer._id.toString() },
    }, { session }]);
  }

  createdTransfer.status = 'COMPLETED';
  createdTransfer.completedAt = new Date();
  await createdTransfer.save({ session });

  return createdTransfer;
}

async function adjustStock({ adjustment, postedBy, session = null }) {
  if (!adjustment) {
    throw new Error('adjustment is required');
  }

  if (adjustment.status !== 'APPROVED') {
    throw new Error('Adjustment must be approved before posting');
  }

  const results = [];

  for (const item of adjustment.items || []) {
    const { variant, adjustmentQuantity, reason, notes } = item;
    if (!mongoose.isValidObjectId(variant)) {
      throw new Error('Each adjustment item requires a valid variant');
    }

    if (typeof adjustmentQuantity !== 'number' || Number.isNaN(adjustmentQuantity)) {
      throw new Error('Adjustment quantity must be numeric');
    }

    const requestedFinalQuantity = Number(item.finalQuantity);
    if (!Number.isFinite(requestedFinalQuantity) || requestedFinalQuantity < 0) {
      throw new Error('Adjustment final quantity must be a non-negative number');
    }

    const balance = await InventoryBalance.findOne({ product: item.product || (await ProductVariant.findById(variant).lean())?.product, variant, warehouse: adjustment.warehouse }).session(session);
    if (!balance) {
      throw new Error(`No inventory balance found for variant ${variant}`);
    }

    const quantityBefore = Number(balance.quantity || 0);
    const nextQuantity = requestedFinalQuantity;
    const actualAdjustmentQuantity = nextQuantity - quantityBefore;

    const updated = await InventoryBalance.findOneAndUpdate(
      { _id: balance._id },
      {
        $set: {
          quantity: nextQuantity,
          availableQuantity: Math.max(0, nextQuantity - Number(balance.reservedQuantity || 0)),
          lastTransactionAt: new Date(),
        },
      },
      { new: true, runValidators: true, session }
    );

    const tx = await InventoryTransaction.create([{
      variant,
      warehouse: adjustment.warehouse,
      type: 'ADJUSTMENT',
      quantity: actualAdjustmentQuantity,
      unitCost: 0,
      totalCost: 0,
      quantityBefore,
      quantityAfter: nextQuantity,
      balanceBefore: quantityBefore,
      balanceAfter: nextQuantity,
      referenceType: 'STOCK_ADJUSTMENT',
      referenceId: adjustment._id,
      reason: reason || 'Inventory adjustment',
      performedBy: postedBy,
      notes: notes || '',
      metadata: { adjustmentId: adjustment._id.toString(), requestedAdjustmentQuantity: adjustmentQuantity },
    }], { session });

    results.push({ updated, transaction: Array.isArray(tx) ? tx[0] : tx });
  }

  adjustment.status = 'POSTED';
  adjustment.postedBy = postedBy;
  adjustment.postedAt = new Date();
  await adjustment.save({ session });

  return { adjustment, results };
}

async function applyStockCount({ countId, postedBy, session = null }) {
  const count = await StockCount.findById(countId).session(session);
  if (!count) {
    throw new Error('Stock count not found');
  }

  if (count.status !== 'APPROVED') {
    throw new Error('Stock count must be approved before posting');
  }

  for (const item of count.items || []) {
    const { variant, countedQuantity } = item;
    const variantDoc = await ProductVariant.findById(variant).session(session).lean();
    if (!variantDoc) {
      throw new Error(`Product variant ${variant} was not found`);
    }
    const balance = await InventoryBalance.findOne({ product: variantDoc.product, variant, warehouse: count.warehouse }).session(session);

    if (!balance) {
      throw new Error(`No inventory balance found for variant ${variant}`);
    }

    const quantityBefore = Number(balance.quantity || 0);
    const nextQuantity = Number(countedQuantity);
    if (!Number.isFinite(nextQuantity) || nextQuantity < 0) {
      throw new Error(`Counted quantity for variant ${variant} must be a non-negative number`);
    }
    const actualDifference = nextQuantity - quantityBefore;
    await InventoryBalance.findOneAndUpdate(
      { _id: balance._id },
      {
        $set: {
          quantity: nextQuantity,
          availableQuantity: Math.max(0, nextQuantity - Number(balance.reservedQuantity || 0)),
          lastTransactionAt: new Date(),
        },
      },
      { new: true, runValidators: true, session }
    );

    await InventoryTransaction.create([{ 
      variant,
      warehouse: count.warehouse,
      type: 'COUNT_ADJUSTMENT',
      quantity: actualDifference,
      unitCost: 0,
      totalCost: 0,
      quantityBefore,
      quantityAfter: nextQuantity,
      balanceBefore: quantityBefore,
      balanceAfter: nextQuantity,
      referenceType: 'CYCLE_COUNT',
      referenceId: count._id,
      reason: 'Stock count adjustment',
      performedBy: postedBy,
      notes: item.notes || '',
      metadata: { countId: count._id.toString(), countedQuantity, systemQuantityAtPosting: quantityBefore },
    }], { session });
  }

  count.status = 'POSTED';
  count.postedBy = postedBy;
  count.postedAt = new Date();
  await count.save({ session });

  return { count };
}

async function applyInventoryTransaction({
  variant,
  warehouse,
  product,
  type,
  quantity,
  unitCost = 0,
  reason = '',
  referenceType = null,
  referenceId = null,
  performedBy,
  notes = '',
  metadata = {},
  session = null,
}) {
  if (!mongoose.isValidObjectId(variant) || !mongoose.isValidObjectId(warehouse) || !mongoose.isValidObjectId(performedBy)) {
    throw new Error('variant, warehouse, and performedBy must be valid ObjectIds');
  }

  if (!type || typeof quantity !== 'number' || Number.isNaN(quantity)) {
    throw new Error('type and numeric quantity are required');
  }

  const variantDoc = await ProductVariant.findById(variant).session(session).lean();
  if (!variantDoc) {
    throw new Error('Variant not found');
  }

  const balance = await getOrCreateInventoryBalance({
    product: product || variantDoc.product,
    variant,
    warehouse,
    session,
  });

  const previousQuantity = Number(balance.quantity || 0);
  const previousReserved = Number(balance.reservedQuantity || 0);
  const previousAvailable = Number(balance.availableQuantity || 0);

  let nextQuantity = previousQuantity;
  let nextReserved = previousReserved;

  switch (type) {
    case 'OPENING_BALANCE':
    case 'PURCHASE':
    case 'PURCHASE_RECEIPT':
    case 'RETURN':
    case 'SALES_RETURN':
    case 'FOUND':
    case 'TRANSFER_IN':
      nextQuantity = previousQuantity + quantity;
      break;

    case 'SALE':
    case 'DAMAGE':
    case 'LOSS':
    case 'PURCHASE_RETURN':
    case 'TRANSFER_OUT':
      nextQuantity = previousQuantity - quantity;
      break;

    case 'ADJUSTMENT':
    case 'COUNT_ADJUSTMENT':
      nextQuantity = quantity;
      break;

    case 'RESERVATION':
      nextReserved = previousReserved + quantity;
      break;

    case 'RELEASE_RESERVATION':
      nextReserved = Math.max(0, previousReserved - quantity);
      break;

    default:
      throw new Error(`Unsupported inventory transaction type: ${type}`);
  }

  nextQuantity = Math.max(0, nextQuantity);
  nextReserved = Math.max(0, nextReserved);

  const balanceAfter = nextQuantity;
  const availableAfter = Math.max(0, balanceAfter - nextReserved);

  const inventoryTransaction = await InventoryTransaction.create([{
    variant,
    warehouse,
    type,
    quantity,
    unitCost: Number(unitCost) || 0,
    totalCost: Number(unitCost || 0) * Math.abs(quantity),
    balanceBefore: previousQuantity,
    balanceAfter,
    referenceType,
    referenceId,
    reason: reason || '',
    performedBy,
    notes: notes || '',
    metadata,
  }], { session });

  const updatedBalance = await InventoryBalance.findOneAndUpdate(
    { product: product || variantDoc.product, variant, warehouse },
    {
      $set: {
        product: product || variantDoc.product,
        variant,
        warehouse,
        quantity: nextQuantity,
        reservedQuantity: nextReserved,
        availableQuantity: availableAfter,
        lastTransactionAt: new Date(),
        status: 'ACTIVE',
        isBlocked: false,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      session,
    },
  );

  return {
    transaction: Array.isArray(inventoryTransaction) ? inventoryTransaction[0] : inventoryTransaction,
    balance: updatedBalance,
    previousQuantity,
    previousReserved,
    previousAvailable,
    nextQuantity,
    nextReserved,
    availableAfter,
  };
}

async function getInventorySummary({ variant, warehouse }) {
  const filter = {};
  if (variant) filter.variant = variant;
  if (warehouse) filter.warehouse = warehouse;

  const balances = await InventoryBalance.find(filter)
    .populate('product', 'name slug')
    .populate('variant', 'sku name sellingPrice status')
    .populate('warehouse', 'name code')
    .lean();

  return {
    count: balances.length,
    balances,
  };
}

module.exports = {
  getOrCreateInventoryBalance,
  writeTransaction,
  initializeOpeningBalance,
  receiveStock,
  issueStock,
  reserveStock,
  releaseReservation,
  fulfillReservation,
  transferStock,
  adjustStock,
  applyStockCount,
  applyInventoryTransaction,
  getInventorySummary,
};
