const test = require('node:test');
const assert = require('node:assert/strict');

const Customer = require('../models/Customer');
const CustomerAddress = require('../models/CustomerAddress');
const Cart = require('../models/Cart');
const SalesOrder = require('../models/SalesOrder');
const SalesOrderItem = require('../models/SalesOrderItem');

test('customer domain models exist with customer-specific fields', () => {
  const customerFields = Customer.schema.obj;
  assert.ok(customerFields.firstName, 'Customer model should include firstName');
  assert.ok(customerFields.email, 'Customer model should include email');
  assert.ok(customerFields.authProviders, 'Customer model should include authProviders');
  assert.equal(customerFields.email.unique, true, 'Customer email should be unique');
  assert.ok(customerFields.status.enum.includes('ACTIVE'));
  assert.ok(customerFields.status.enum.includes('BLOCKED'));
});

test('customer address model is scoped to customer', () => {
  const customerAddressFields = CustomerAddress.schema.obj;
  assert.ok(customerAddressFields.customer, 'CustomerAddress should belong to a customer');
  assert.ok(customerAddressFields.type.enum.includes('SHIPPING'));
  assert.ok(customerAddressFields.type.enum.includes('BILLING'));
  assert.ok(customerAddressFields.type.enum.includes('BOTH'));
});

test('sales order model is customer-owned and not user-owned', () => {
  const orderFields = SalesOrder.schema.obj;
  assert.ok(orderFields.customer, 'SalesOrder should belong to a customer');
  assert.equal(orderFields.user, undefined, 'SalesOrder should not use User._id for customer ownership');
  assert.ok(orderFields.orderStatus.enum.includes('PENDING'));
  assert.ok(orderFields.paymentStatus.enum.includes('PENDING'));
});

test('cart and order item models are dedicated storefront models', () => {
  assert.ok(Cart.schema.obj.customer, 'Cart should belong to a customer');
  assert.ok(SalesOrderItem.schema.obj.customer, 'SalesOrderItem should reference the owning customer');
  assert.ok(SalesOrderItem.schema.obj.product, 'SalesOrderItem should keep a product snapshot');
});
