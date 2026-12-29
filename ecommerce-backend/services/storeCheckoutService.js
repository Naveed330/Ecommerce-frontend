const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { effectiveVariantPricing } = require('./variantPricing');
const { DEMO_CATALOG } = require('../config/storeDemoCatalog');

// Keep in sync with the storefront display constants (storeCartSlice / checkoutData).
const { qualifiesForFreeDelivery } = require('./storeShipping');
const STANDARD_SHIPPING_FEE = 20;
// Decimal rate, e.g. 0.05 for 5%.
const VAT_RATE = Number(process.env.STORE_VAT_RATE ?? 0.05);
if (!Number.isFinite(VAT_RATE) || VAT_RATE < 0 || VAT_RATE > 1) {
  throw new Error('STORE_VAT_RATE must be a decimal between 0 and 1');
}
const PROMO_CODES = { OUDWOOD10: 0.1 };
const MAX_LINES = 50;
const MAX_QUANTITY = 99;
const PAYMENT_METHODS = ['STRIPE', 'COD'];
// Flat surcharge per payment method, in the store currency.
const PAYMENT_FEES = { COD: 10 };

class CheckoutError extends Error {
  constructor(message, statusCode = 400, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function normalizeItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new CheckoutError('Your bag is empty');
  }
  if (rawItems.length > MAX_LINES) {
    throw new CheckoutError(`A maximum of ${MAX_LINES} lines is allowed per order`);
  }

  return rawItems.map((item) => ({
    productId: String(item?.productId || '').trim(),
    variantId: item?.variantId ? String(item.variantId).trim() : null,
    variantLabel: String(item?.variantLabel || '').trim().slice(0, 120),
    quantity: Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(item?.quantity)) || 1)),
  }));
}

function resolvePromo(promoCode) {
  const code = String(promoCode || '').trim().toUpperCase();
  if (!code) return { code: null, rate: 0, status: 'none' };
  const rate = PROMO_CODES[code];
  return rate ? { code, rate, status: 'applied' } : { code, rate: 0, status: 'invalid' };
}

// Card checkout is available for every product, including older catalog records
// that only contain retired payment providers.
function allowedMethods(list) {
  if (!Array.isArray(list) || list.length === 0) return [...PAYMENT_METHODS];
  return [...new Set(['STRIPE', ...list.filter((entry) => PAYMENT_METHODS.includes(entry))])];
}

function pickImage(product, variant) {
  const images = (product.images?.length ? product.images : variant?.images) || [];
  const sorted = [...images].sort((a, b) => Number(a?.sortOrder || 0) - Number(b?.sortOrder || 0));
  const first = sorted[0];
  return typeof first === 'string' ? first : first?.url || '';
}

// Re-prices a storefront bag on the server. Client prices are never trusted.
// Every requested line comes back in `items` (same order) flagged as available/eligible; only lines that
// are available AND payable with `paymentMethod` are counted in the totals and returned in `lines`.
async function priceCart(rawItems, promoCode, paymentMethod = null) {
  const items = normalizeItems(rawItems);
  const method = paymentMethod ? String(paymentMethod).trim().toUpperCase() : null;
  if (method && !PAYMENT_METHODS.includes(method)) {
    throw new CheckoutError('Unsupported payment method');
  }

  const productIds = [...new Set(items.map((item) => item.productId).filter((id) => mongoose.isValidObjectId(id)))];
  const products = productIds.length
    ? await Product.find({ _id: { $in: productIds }, status: 'ACTIVE' }).lean()
    : [];
  const productById = new Map(products.map((product) => [String(product._id), product]));

  const variants = productIds.length
    ? await ProductVariant.find({ product: { $in: productIds }, status: 'ACTIVE' }).lean()
    : [];
  const variantsByProduct = new Map();
  for (const raw of variants) {
    const variant = effectiveVariantPricing(raw);
    const key = String(variant.product);
    if (!variantsByProduct.has(key)) variantsByProduct.set(key, []);
    variantsByProduct.get(key).push(variant);
  }

  const balances = variants.length
    ? await InventoryBalance.find({
      variant: { $in: variants.map((variant) => variant._id) },
      status: 'ACTIVE',
      isBlocked: false,
    }).lean()
    : [];
  const stockByVariant = new Map();
  for (const balance of balances) {
    const key = String(balance.variant);
    stockByVariant.set(key, (stockByVariant.get(key) || 0) + Number(balance.availableQuantity || 0));
  }

  const requestedByVariant = new Map();
  const results = items.map((item) => {
    const base = {
      productKey: item.productId,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      available: false,
      reason: 'unavailable',
      paymentMethods: [],
    };

    const demo = DEMO_CATALOG.get(item.productId);
    if (demo) {
      const unitPrice = roundMoney(demo.price);
      return {
        ...base,
        product: null,
        variant: null,
        name: demo.name,
        image: demo.image,
        unitPrice,
        lineTotal: roundMoney(unitPrice * item.quantity),
        available: true,
        reason: null,
        paymentMethods: allowedMethods(demo.paymentMethods),
      };
    }

    const product = productById.get(item.productId);
    const productVariants = variantsByProduct.get(item.productId) || [];
    const variant = item.variantId
      ? productVariants.find((entry) => String(entry._id) === item.variantId)
      : [...productVariants].sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0))[0];
    if (!product || !variant) return { ...base, name: '', image: '', unitPrice: 0, lineTotal: 0 };

    const unitPrice = roundMoney(variant.sellingPrice);
    const variantKey = String(variant._id);
    const requested = (requestedByVariant.get(variantKey) || 0) + item.quantity;
    requestedByVariant.set(variantKey, requested);
    const inStock = requested <= Number(stockByVariant.get(variantKey) || 0);

    return {
      ...base,
      product: product._id,
      freeDelivery: product.freeDelivery === true,
      variant: variant._id,
      slug: product.slug || '',
      name: product.name,
      variantLabel: item.variantLabel || variant.name || '',
      image: pickImage(product, variant),
      unitPrice,
      lineTotal: roundMoney(unitPrice * item.quantity),
      available: inStock,
      reason: inStock ? null : 'out_of_stock',
      paymentMethods: inStock ? allowedMethods(product.paymentMethods) : [],
    };
  });

  for (const result of results) {
    result.included = result.available && (!method || result.paymentMethods.includes(method));
  }

  const lines = results
    .filter((result) => result.included)
    .map((result) => ({
      product: result.product,
      freeDelivery: result.freeDelivery === true,
      productKey: result.productKey,
      slug: result.slug || '',
      variant: result.variant,
      name: result.name,
      variantLabel: result.variantLabel,
      image: result.image,
      unitPrice: result.unitPrice,
      quantity: result.quantity,
      lineTotal: result.lineTotal,
    }));

  const promo = resolvePromo(promoCode);
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const discount = roundMoney(subtotal * promo.rate);
  const shipping = subtotal <= 0 || qualifiesForFreeDelivery(subtotal, lines) ? 0 : STANDARD_SHIPPING_FEE;
  const taxableAmount = roundMoney(subtotal - discount);
  const tax = roundMoney(taxableAmount * VAT_RATE);
  const paymentFee = method && lines.length ? PAYMENT_FEES[method] || 0 : 0;
  const grandTotal = roundMoney(subtotal - discount + shipping + tax + paymentFee);

  return {
    paymentMethod: method,
    lines,
    items: results,
    promo: { code: promo.code, status: promo.status },
    taxDetails: { rate: VAT_RATE, taxableAmount, includedInPrices: false },
    totals: { subtotal, discount, shipping, tax, paymentFee, grandTotal },
  };
}

module.exports = {
  CheckoutError,
  priceCart,
  PAYMENT_METHODS,
  PAYMENT_FEES,
  VAT_RATE,
};
