const mongoose = require('mongoose');

const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const CustomerAddress = require('../models/CustomerAddress');
const SalesOrder = require('../models/SalesOrder');
const SalesOrderItem = require('../models/SalesOrderItem');
const { reserveStock, releaseReservation } = require('../services/InventoryService');

function createOrderNumber() {
  return `SO-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

async function findWarehouseForReservation({ productId, variantId, quantity, session }) {
  return InventoryBalance.findOne({
    product: productId,
    variant: variantId,
    status: 'ACTIVE',
    isBlocked: false,
    availableQuantity: { $gte: quantity },
  })
    .sort({ availableQuantity: -1, updatedAt: 1 })
    .session(session)
    .lean();
}

async function validateOrderAddresses({ customerId, shippingAddressId, billingAddressId, session }) {
  const [shippingAddress, billingAddress] = await Promise.all([
    CustomerAddress.findOne({ _id: shippingAddressId, customer: customerId }).session(session),
    CustomerAddress.findOne({ _id: billingAddressId, customer: customerId }).session(session),
  ]);

  if (!shippingAddress || !billingAddress) {
    throw new Error('Shipping or billing address is invalid for this customer');
  }

  return { shippingAddress, billingAddress };
}

async function listCustomerOrders(req, res) {
  try {
    const orders = await SalesOrder.find({ customer: req.customer._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error('List customer orders error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getCustomerOrder(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Order ID must be valid' });
    }

    const order = await SalesOrder.findOne({ _id: id, customer: req.customer._id }).lean();
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const items = await SalesOrderItem.find({ order: order._id, customer: req.customer._id })
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json({ order, items });
  } catch (error) {
    console.error('Get customer order error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createCustomerOrder(req, res) {
  const session = await mongoose.startSession();

  try {
    const idempotencyKey = String(req.get('Idempotency-Key') || '').trim();
    if (!idempotencyKey) {
      return res.status(400).json({ message: 'Idempotency-Key header is required' });
    }

    const { shippingAddressId, billingAddressId } = req.body || {};

    if (!mongoose.isValidObjectId(shippingAddressId) || !mongoose.isValidObjectId(billingAddressId)) {
      return res.status(400).json({ message: 'shippingAddressId and billingAddressId must be valid' });
    }

    let createdOrder = null;
    let isExistingIdempotentOrder = false;

    await session.withTransaction(async () => {
      const existingOrder = await SalesOrder.findOne({
        customer: req.customer._id,
        idempotencyKey,
      }).session(session);

      if (existingOrder) {
        createdOrder = existingOrder;
        isExistingIdempotentOrder = true;
        return;
      }

      await validateOrderAddresses({
        customerId: req.customer._id,
        shippingAddressId,
        billingAddressId,
        session,
      });

      const cart = await Cart.findOne({ customer: req.customer._id }).session(session);
      if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
        throw new Error('Cart is empty');
      }

      const orderItemsPayload = [];
      const reservations = [];
      let subtotal = 0;

      for (const item of cart.items) {
        const [product, variant] = await Promise.all([
          Product.findOne({ _id: item.product, status: 'ACTIVE' }).session(session).lean(),
          ProductVariant.findOne({ _id: item.variant, status: 'ACTIVE' }).session(session).lean(),
        ]);

        if (!product) {
          throw new Error(`Product is inactive or missing for item ${String(item.productName || '')}`);
        }

        if (!variant) {
          throw new Error(`Variant is inactive or missing for SKU ${String(item.sku || '')}`);
        }

        const quantity = Number(item.quantity || 0);
        if (!Number.isInteger(quantity) || quantity <= 0) {
          throw new Error('Cart contains invalid quantity');
        }

        const unitPrice = Number(variant.sellingPrice || 0);
        const lineSubtotal = unitPrice * quantity;

        const warehouseBalance = await findWarehouseForReservation({
          productId: product._id,
          variantId: variant._id,
          quantity,
          session,
        });

        if (!warehouseBalance) {
          throw new Error(`Insufficient stock for variant ${variant.sku}`);
        }

        orderItemsPayload.push({
          product: product._id,
          variant: variant._id,
          productName: product.name,
          variantName: variant.name,
          sku: variant.sku,
          unitPrice,
          quantity,
          subtotal: lineSubtotal,
          attributes: variant.attributes || [],
          image: (variant.images && variant.images[0] && variant.images[0].url)
            || (product.images && product.images[0] && product.images[0].url)
            || null,
          warehouse: warehouseBalance.warehouse,
        });

        subtotal += lineSubtotal;
      }

      const discount = 0;
      const shipping = 0;
      const tax = 0;
      const grandTotal = subtotal - discount + shipping + tax;

      const order = await SalesOrder.create([
        {
          customer: req.customer._id,
          orderNumber: createOrderNumber(),
          shippingAddress: shippingAddressId,
          billingAddress: billingAddressId,
          currency: cart.currency || 'AED',
          subtotal,
          discount,
          shipping,
          tax,
          grandTotal,
          orderStatus: 'PENDING',
          paymentStatus: 'PENDING',
          fulfillmentStatus: 'UNFULFILLED',
          idempotencyKey,
          metadata: {
            reservationIds: [],
          },
        },
      ], { session });

      const created = Array.isArray(order) ? order[0] : order;

      const orderItems = orderItemsPayload.map((item) => ({
        customer: req.customer._id,
        order: created._id,
        product: item.product,
        variant: item.variant,
        productName: item.productName,
        variantName: item.variantName,
        sku: item.sku,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        subtotal: item.subtotal,
        attributes: item.attributes,
        image: item.image,
      }));

      await SalesOrderItem.create(orderItems, { session });

      for (const item of orderItemsPayload) {
        const reserveResult = await reserveStock({
          variant: item.variant,
          warehouse: item.warehouse,
          product: item.product,
          quantity: item.quantity,
          referenceType: 'SALES_ORDER',
          referenceId: created._id,
          reservedBy: null,
          reservedByCustomer: req.customer._id,
          notes: `Customer order ${created.orderNumber}`,
          session,
        });

        reservations.push(reserveResult.reservation);
      }

      const reservationIds = reservations.map((reservation) => reservation._id);
      created.reservationId = reservationIds[0] || null;
      created.metadata = {
        ...(created.metadata || {}),
        reservationIds,
      };

      await created.save({ session });

      cart.items = [];
      await cart.save({ session });

      createdOrder = created;
    });

    if (!createdOrder) {
      return res.status(500).json({ message: 'Unable to create order' });
    }

    const items = await SalesOrderItem.find({ order: createdOrder._id, customer: req.customer._id }).lean();

    const statusCode = isExistingIdempotentOrder ? 200 : 201;

    return res.status(statusCode).json({
      message: 'Order created successfully',
      order: createdOrder,
      items,
    });
  } catch (error) {
    console.error('Create customer order error:', error);

    if (error && error.code === 11000) {
      const existingOrder = await SalesOrder.findOne({
        customer: req.customer._id,
        idempotencyKey: String(req.get('Idempotency-Key') || '').trim(),
      });

      if (existingOrder) {
        const items = await SalesOrderItem.find({ order: existingOrder._id, customer: req.customer._id }).lean();

        return res.status(200).json({
          message: 'Order already exists for this idempotency key',
          order: existingOrder,
          items,
        });
      }
    }

    if (String(error.message || '').toLowerCase().includes('insufficient stock')) {
      return res.status(409).json({ message: error.message });
    }

    if (String(error.message || '').toLowerCase().includes('idempotency')) {
      return res.status(409).json({ message: error.message });
    }

    return res.status(400).json({ message: error.message || 'Unable to create order' });
  } finally {
    await session.endSession();
  }
}

async function cancelCustomerOrder(req, res) {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Order ID must be valid' });
    }

    let updatedOrder = null;

    await session.withTransaction(async () => {
      const order = await SalesOrder.findOne({ _id: id, customer: req.customer._id }).session(session);
      if (!order) {
        throw new Error('Order not found');
      }

      if (order.orderStatus === 'CANCELLED') {
        updatedOrder = order;
        return;
      }

      if (!['PENDING', 'CONFIRMED'].includes(order.orderStatus)) {
        throw new Error('Order cannot be cancelled in its current status');
      }

      const reservationIds = [
        ...(Array.isArray(order.metadata?.reservationIds) ? order.metadata.reservationIds : []),
        ...(order.reservationId ? [order.reservationId] : []),
      ].map((value) => String(value));

      const uniqueReservationIds = [...new Set(reservationIds)]
        .filter((value) => mongoose.isValidObjectId(value));

      for (const reservationId of uniqueReservationIds) {
        await releaseReservation({
          reservationId,
          quantity: null,
          releasedBy: null,
          notes: `Customer cancelled order ${order.orderNumber}`,
          session,
        });
      }

      order.orderStatus = 'CANCELLED';
      order.fulfillmentStatus = 'CANCELLED';
      order.paymentStatus = order.paymentStatus === 'PAID' ? 'REFUNDED' : order.paymentStatus;
      await order.save({ session });

      updatedOrder = order;
    });

    if (!updatedOrder) {
      return res.status(404).json({ message: 'Order not found' });
    }

    return res.status(200).json({
      message: 'Order cancelled successfully',
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Cancel customer order error:', error);

    if (String(error.message || '').toLowerCase().includes('not found')) {
      return res.status(404).json({ message: error.message });
    }

    return res.status(400).json({ message: error.message || 'Unable to cancel order' });
  } finally {
    await session.endSession();
  }
}

module.exports = {
  listCustomerOrders,
  getCustomerOrder,
  createCustomerOrder,
  cancelCustomerOrder,
};
