const express = require('express');

const {
  listCustomerOrders,
  getCustomerOrder,
  createCustomerOrder,
  cancelCustomerOrder,
} = require('../controllers/customerOrderController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');

const router = express.Router();

router.post('/', isCustomerAuth, loadActiveCustomer, createCustomerOrder);
router.get('/', isCustomerAuth, loadActiveCustomer, listCustomerOrders);
router.get('/:id', isCustomerAuth, loadActiveCustomer, getCustomerOrder);
router.post('/:id/cancel', isCustomerAuth, loadActiveCustomer, cancelCustomerOrder);

module.exports = router;
