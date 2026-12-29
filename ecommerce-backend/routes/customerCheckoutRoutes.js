const express = require('express');

const { previewCheckout } = require('../controllers/customerCheckoutController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');

const router = express.Router();

router.post('/preview', isCustomerAuth, loadActiveCustomer, previewCheckout);

module.exports = router;
