const InventoryBalance = require('../models/InventoryBalance');
const InventoryTransaction = require('../models/InventoryTransaction');
const StoreOrder = require('../models/StoreOrder');

// Storefront order stock lifecycle:
//   reserveOrderStock  â€“ order confirmed/paid: move units from available â†’ reserved (per warehouse)
//   releaseOrderStock  â€“ order cancelled: give reserved units back
//   issueOrderStock    â€“ order shipped: reserved units leave the warehouse (SALE transaction)
// Demo products (no variant) are skipped. Each step is guarded by an atomic stockStatus transition so
// webhook retries / double clicks never reserve or release twice.

async function claimTransition(orderId, fromStatuses, toStatus) {
  const result = await StoreOrder.updateOne(
    { _id: orderId, stockStatus: { $in: fromStatuses } },
    { $set: { stockStatus: toStatus } },
  );
  return result.modifiedCount === 1;
}

async function reserveLine(line) {
  const allocations = [];
  let remaining = Number(line.quantity || 0);

  const balances = await InventoryBalance.find({
    product: line.product,
    variant: line.variant,
    status: 'ACTIVE',
    isBlocked: false,
    availableQuantity: { $gt: 0 },
  })
    .sort({ availableQuantity: -1 })
    .lean();

  for (const balance of balances) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, Number(balance.availableQuantity || 0));
    if (take <= 0) continue;

    // Conditional update so two concurrent orders can't both take the same units.
    const updated = await InventoryBalance.findOneAndUpdate(
      { _id: balance._id, availableQuantity: { $gte: take } },
      { $inc: { reservedQuantity: take, availableQuantity: -take }, $set: { lastTransactionAt: new Date() } },
      { returnDocument: 'after' },
    );
    if (!updated) continue;

    allocations.push({ warehouse: balance.warehouse, quantity: take });
    remaining -= take;
  }

  return { allocations, shortfall: remaining > 0 };
}

async function reserveOrderStock(order) {
  if (!order?._id) return order;
  const claimed = await claimTransition(order._id, ['NONE', null], 'RESERVING');
  if (!claimed) return order;

  let shortfall = false;
  const items = order.items.map((item) => (typeof item.toObject === 'function' ? item.toObject() : { ...item }));

  for (const item of items) {
    if (!item.product || !item.variant) continue;
    const result = await reserveLine(item);
    item.allocations = result.allocations;
    if (result.shortfall) shortfall = true;
  }

  const stockStatus = shortfall ? 'SHORTFALL' : 'RESERVED';
  await StoreOrder.updateOne({ _id: order._id }, { $set: { items, stockStatus } });
  order.items = items;
  order.stockStatus = stockStatus;
  return order;
}

async function releaseOrderStock(order) {
  if (!order?._id) return order;
  const claimed = await claimTransition(order._id, ['RESERVED', 'SHORTFALL'], 'RELEASED');
  if (!claimed) return order;

  for (const item of order.items) {
    for (const allocation of item.allocations || []) {
      const quantity = Number(allocation.quantity || 0);
      if (quantity <= 0) continue;
      await InventoryBalance.updateOne(
        {
          product: item.product,
          variant: item.variant,
          warehouse: allocation.warehouse,
          reservedQuantity: { $gte: quantity },
        },
        { $inc: { reservedQuantity: -quantity, availableQuantity: quantity }, $set: { lastTransactionAt: new Date() } },
      );
    }
  }

  order.stockStatus = 'RELEASED';
  return order;
}

async function issueOrderStock(order, performedBy) {
  if (!order?._id || !performedBy) return order;
  const claimed = await claimTransition(order._id, ['RESERVED', 'SHORTFALL'], 'ISSUED');
  if (!claimed) return order;

  for (const item of order.items) {
    for (const allocation of item.allocations || []) {
      const quantity = Number(allocation.quantity || 0);
      if (quantity <= 0) continue;

      const before = await InventoryBalance.findOneAndUpdate(
        {
          product: item.product,
          variant: item.variant,
          warehouse: allocation.warehouse,
          reservedQuantity: { $gte: quantity },
          quantity: { $gte: quantity },
        },
        { $inc: { quantity: -quantity, reservedQuantity: -quantity }, $set: { lastTransactionAt: new Date() } },
        { returnDocument: 'before' },
      );
      if (!before) {
        console.warn(`Store order ${order.orderNumber}: could not issue ${quantity} of variant ${item.variant}`);
        continue;
      }

      await InventoryTransaction.create({
        variant: item.variant,
        warehouse: allocation.warehouse,
        type: 'SALE',
        quantity: -quantity,
        unitCost: 0,
        totalCost: 0,
        balanceBefore: Number(before.quantity || 0),
        balanceAfter: Number(before.quantity || 0) - quantity,
        referenceType: 'STORE_ORDER',
        referenceId: order._id,
        reason: `Store order ${order.orderNumber} shipped`,
        performedBy,
        metadata: { orderNumber: order.orderNumber },
      });
    }
  }

  order.stockStatus = 'ISSUED';
  return order;
}

module.exports = {
  reserveOrderStock,
  releaseOrderStock,
  issueOrderStock,
};
