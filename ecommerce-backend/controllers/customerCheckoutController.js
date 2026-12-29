const mongoose = require('mongoose');

const Cart = require('../models/Cart');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const CustomerAddress = require('../models/CustomerAddress');
const { effectiveVariantPricing } = require('../services/variantPricing');

function getStockLevelStatus(quantity) {
  const numericQuantity = Number(quantity || 0);
  if (numericQuantity <= 0) return 'OUT_OF_STOCK';
  if (numericQuantity <= 5) return 'LOW_STOCK';
  return 'IN_STOCK';
}

async function collectVariantAvailability(productId, variantId) {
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

async function previewCheckout(req, res) {
  try {
    const { shippingAddressId, billingAddressId } = req.body || {};

    if (!mongoose.isValidObjectId(shippingAddressId) || !mongoose.isValidObjectId(billingAddressId)) {
      return res.status(400).json({ message: 'shippingAddressId and billingAddressId must be valid' });
    }

    const [shippingAddress, billingAddress, cart] = await Promise.all([
      CustomerAddress.findOne({ _id: shippingAddressId, customer: req.customer._id }).lean(),
      CustomerAddress.findOne({ _id: billingAddressId, customer: req.customer._id }).lean(),
      Cart.findOne({ customer: req.customer._id }).lean(),
    ]);

    if (!shippingAddress || !billingAddress) {
      return res.status(400).json({ message: 'Shipping or billing address is invalid for this customer' });
    }

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    const previewItems = [];
    let subtotal = 0;

    for (const item of cart.items) {
      const [product, variant] = await Promise.all([
        Product.findOne({ _id: item.product, status: 'ACTIVE' }).lean(),
        ProductVariant.findOne({ _id: item.variant, status: 'ACTIVE' }).lean(),
      ]);

      if (!product) {
        return res.status(400).json({ message: `Product is inactive or missing for item ${String(item.productName || '')}` });
      }

      if (!variant) {
        return res.status(400).json({ message: `Variant is inactive or missing for SKU ${String(item.sku || '')}` });
      }

      const unitPrice = Number(effectiveVariantPricing(variant).sellingPrice || 0);
      const quantity = Number(item.quantity || 0);
      const itemSubtotal = unitPrice * quantity;
      const availability = await collectVariantAvailability(product._id, variant._id);

      if (availability.totalAvailable < quantity) {
        return res.status(409).json({
          message: `Insufficient stock for ${variant.sku}`,
          conflict: {
            variantId: variant._id,
            requestedQuantity: quantity,
            availableQuantity: availability.totalAvailable,
          },
        });
      }

      previewItems.push({
        product: product._id,
        variant: variant._id,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        quantity,
        unitPrice,
        subtotal: itemSubtotal,
        stockSummary: availability,
      });

      subtotal += itemSubtotal;
    }

    const discount = 0;
    const shipping = 0;
    const tax = 0;
    const grandTotal = subtotal - discount + shipping + tax;

    return res.status(200).json({
      message: 'Checkout preview generated',
      currency: cart.currency || 'AED',
      shippingAddress,
      billingAddress,
      items: previewItems,
      totals: {
        subtotal,
        discount,
        shipping,
        tax,
        grandTotal,
      },
    });
  } catch (error) {
    console.error('Preview checkout error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  previewCheckout,
};
