const express = require('express');

const {
  createCustomerAddress,
  listCustomerAddresses,
  updateCustomerAddress,
  deleteCustomerAddress,
} = require('../controllers/customerAddressController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');

const router = express.Router();

router.post('/', isCustomerAuth, loadActiveCustomer, createCustomerAddress);
router.get('/', isCustomerAuth, loadActiveCustomer, listCustomerAddresses);
router.put('/:id', isCustomerAuth, loadActiveCustomer, updateCustomerAddress);
router.delete('/:id', isCustomerAuth, loadActiveCustomer, deleteCustomerAddress);

module.exports = router;
