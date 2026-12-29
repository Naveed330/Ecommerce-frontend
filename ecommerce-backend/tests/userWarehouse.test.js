const test = require('node:test');
const assert = require('node:assert/strict');

const UserWarehouse = require('../models/UserWarehouse');

test('UserWarehouse has a single default warehouse per user', () => {
  const indexes = UserWarehouse.schema.indexes();

  const hasDefaultIndex = indexes.some((index) => {
    const spec = Array.isArray(index) ? index[0] : index;
    const partial = Array.isArray(index) ? index[1] : {};

    return (
      spec &&
      typeof spec === 'object' &&
      spec.user === 1 &&
      (spec.isDefault === 1 || spec.isDefault === true) &&
      partial &&
      partial.unique === true &&
      partial.partialFilterExpression &&
      partial.partialFilterExpression.isDefault === true
    );
  });

  assert.equal(hasDefaultIndex, true, 'Expected a unique partial index that enforces one default warehouse per user.');
});
