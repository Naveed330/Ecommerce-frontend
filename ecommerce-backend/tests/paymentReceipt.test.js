const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPaymentReceiptEmailTemplate } = require('../services/emailTemplateService');

test('payment receipt contains saved order lines, prices and totals', () => {
  const receipt = buildPaymentReceiptEmailTemplate({ order: {
    orderNumber: 'OW-123', currency: 'AED',
    shippingAddress: { fullName: 'Customer <Test>' },
    items: [{ name: 'Oud <Premium>', quantity: 2, unitPrice: 50, lineTotal: 100 }],
    subtotal: 100, discount: 0, shipping: 10, tax: 5, grandTotal: 115,
  } });
  assert.match(receipt.subject, /OW-123/);
  assert.match(receipt.html, /Oud &lt;Premium&gt;/);
  assert.match(receipt.html, /Customer &lt;Test&gt;/);
  assert.match(receipt.html, /AED 50\.00/);
  assert.match(receipt.text, /Total paid: AED 115\.00/);
  assert.match(receipt.text, /Qty: 2/);
});
