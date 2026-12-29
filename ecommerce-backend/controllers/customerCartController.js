const mongoose = require('mongoose');

const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');

function getStockLevelStatus(quantity) {
  const numericQuantity = Number(quantity || 0);
  if (numericQuantity <= 0) return 'OUT_OF_STOCK';
  if (numericQuantity <= 5) return 'LOW_STOCK';
  return 'IN_STOCK';
}

async function getAvailabilityForVariant(productId, variantId) {
  const balances = await InventoryBalance.find({
    product: productId,
    variant: variantId,
    status: 'ACTIVE',
    isBlocked: false,
  }).lean();

  const totalAvailable = balances.reduce((sum, balance) => sum + Number(balance.availableQuantity || 0), 0);
  return {
    totalAvailable,
    status: getStockLevelStatus(totalAvailable),
  };
}

async function ensureCart(customerId) {
  let cart = await Cart.findOne({ customer: customerId });
  if (!cart) {
    cart = await Cart.create({ customer: customerId, items: [], currency: 'AED' });
  }
  return cart;
}

function mapCartResponse(cart, availabilityMap = new Map()) {
  const items = (cart.items || []).map((item) => {
    const availability = availabilityMap.get(String(item.variant)) || { totalAvailable: 0, status: 'OUT_OF_STOCK' };
    return {
      product: item.product,
      variant: item.variant,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice || 0),
      subtotal: Number(item.unitPrice || 0) * Number(item.quantity || 0),
      productName: item.productName,
      variantName: item.variantName,
      sku: item.sku,
      image: item.image,
      stockSummary: availability,
    };
  });

  const subtotal = items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);

  return {
    _id: cart._id,
    customer: cart.customer,
    currency: cart.currency,
    items,
    subtotal,
    itemCount: items.length,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
  };
}

async function buildAvailabilityMap(items) {
  const availabilityMap = new Map();

  for (const item of items || []) {
    const availability = await getAvailabilityForVariant(item.product, item.variant);
    availabilityMap.set(String(item.variant), availability);
  }

  return availabilityMap;
}

async function getCustomerCart(req, res) {
  try {
    const cart = await ensureCart(req.customer._id);
    const availabilityMap = await buildAvailabilityMap(cart.items || []);

    return res.status(200).json({
      cart: mapCartResponse(cart, availabilityMap),
    });
  } catch (error) {
    console.error('Get customer cart error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function addCartItem(req, res) {
  try {
    const { variantId, quantity } = req.body || {};
    const requestedQuantity = Number(quantity || 0);

    if (!mongoose.isValidObjectId(variantId)) {
      return res.status(400).json({ message: 'variantId must be valid' });
    }

    if (!Number.isInteger(requestedQuantity) || requestedQuantity <= 0) {
      return res.status(400).json({ message: 'quantity must be a positive integer' });
    }

    const variant = await ProductVariant.findOne({ _id: variantId, status: 'ACTIVE' }).lean();
    if (!variant) {
      return res.status(404).json({ message: 'Active variant not found' });
    }

    const product = await Product.findOne({ _id: variant.product, status: 'ACTIVE' }).lean();
    if (!product) {
      return res.status(404).json({ message: 'Active product not found' });
    }

    const cart = await ensureCart(req.customer._id);

    const index = cart.items.findIndex((item) => String(item.variant) === String(variant._id));
    if (index >= 0) {
      cart.items[index].quantity += requestedQuantity;
      cart.items[index].unitPrice = Number(effectiveVariantPricing(variant).sellingPrice || 0);
      cart.items[index].productName = product.name;
      cart.items[index].variantName = variant.name;
      cart.items[index].sku = variant.sku;
      cart.items[index].image = (variant.images && variant.images[0] && variant.images[0].url)
        || (product.images && product.images[0] && product.images[0].url)
        || null;
    } else {
      cart.items.push({
        product: product._id,
        variant: variant._id,
        quantity: requestedQuantity,
        unitPrice: Number(effectiveVariantPricing(variant).sellingPrice || 0),
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        image: (variant.images && variant.images[0] && variant.images[0].url)
          || (product.images && product.images[0] && product.images[0].url)
          || null,
      });
    }

    await cart.save();

    const availabilityMap = await buildAvailabilityMap(cart.items || []);

    return res.status(200).json({
      message: 'Cart item added successfully',
      cart: mapCartResponse(cart, availabilityMap),
    });
  } catch (error) {
    console.error('Add cart item error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateCartItem(req, res) {
  try {
    const { variantId } = req.params;
    const { quantity } = req.body || {};

    if (!mongoose.isValidObjectId(variantId)) {
      return res.status(400).json({ message: 'Variant ID must be valid' });
    }

    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 0) {
      return res.status(400).json({ message: 'quantity must be a non-negative integer' });
    }

    const cart = await ensureCart(req.customer._id);
    const index = cart.items.findIndex((item) => String(item.variant) === String(variantId));

    if (index < 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    if (Number(quantity) === 0) {
      cart.items.splice(index, 1);
    } else {
      cart.items[index].quantity = Number(quantity);

      const variant = await ProductVariant.findOne({ _id: variantId, status: 'ACTIVE' }).lean();
      if (!variant) {
        return res.status(400).json({ message: 'Variant is no longer active' });
      }

      cart.items[index].unitPrice = Number(effectiveVariantPricing(variant).sellingPrice || 0);
    }

    await cart.save();

    const availabilityMap = await buildAvailabilityMap(cart.items || []);

    return res.status(200).json({
      message: 'Cart item updated successfully',
      cart: mapCartResponse(cart, availabilityMap),
    });
  } catch (error) {
    console.error('Update cart item error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function removeCartItem(req, res) {
  try {
    const { variantId } = req.params;

    if (!mongoose.isValidObjectId(variantId)) {
      return res.status(400).json({ message: 'Variant ID must be valid' });
    }

    const cart = await ensureCart(req.customer._id);
    const index = cart.items.findIndex((item) => String(item.variant) === String(variantId));

    if (index < 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }

    cart.items.splice(index, 1);
    await cart.save();

    const availabilityMap = await buildAvailabilityMap(cart.items || []);

    return res.status(200).json({
      message: 'Cart item removed successfully',
      cart: mapCartResponse(cart, availabilityMap),
    });
  } catch (error) {
    console.error('Remove cart item error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function clearCart(req, res) {
  try {
    const cart = await ensureCart(req.customer._id);
    cart.items = [];
    await cart.save();

    return res.status(200).json({
      message: 'Cart cleared successfully',
      cart: mapCartResponse(cart, new Map()),
    });
  } catch (error) {
    console.error('Clear cart error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  getCustomerCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
};
const { effectiveVariantPricing } = require('../services/variantPricing');
