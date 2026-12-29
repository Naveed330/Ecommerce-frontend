const express = require('express');

const {
  getCheckoutConfig,
  quoteCheckout,
  createPaymentIntent,
  prepareCardOrder,
  placeStoreOrder,
  getStoreOrder,
} = require('../controllers/storeCheckoutController');
const { attachOptionalCustomer } = require('../middlewares/customerAuthMiddleware');
const { checkoutRateLimit } = require('../middlewares/checkoutRateLimit');

const router = express.Router();

router.get('/config', getCheckoutConfig);
router.post('/quote', checkoutRateLimit(120), quoteCheckout);
router.post('/prepare', checkoutRateLimit(20), attachOptionalCustomer, prepareCardOrder);
// Signed-in shoppers get the order linked to their account; guests check out as before.
router.post('/payment-intent', checkoutRateLimit(20), attachOptionalCustomer, createPaymentIntent);
router.post('/orders', attachOptionalCustomer, placeStoreOrder);
router.get('/orders/:orderNumber', getStoreOrder);

module.exports = router;
