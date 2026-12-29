const express = require('express');

const {
  getCustomerCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} = require('../controllers/customerCartController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');

const router = express.Router();

router.get('/', isCustomerAuth, loadActiveCustomer, getCustomerCart);
router.post('/items', isCustomerAuth, loadActiveCustomer, addCartItem);
router.put('/items/:variantId', isCustomerAuth, loadActiveCustomer, updateCartItem);
router.delete('/items/:variantId', isCustomerAuth, loadActiveCustomer, removeCartItem);
router.delete('/', isCustomerAuth, loadActiveCustomer, clearCart);

module.exports = router;
