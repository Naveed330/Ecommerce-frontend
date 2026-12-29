const express = require('express');

const {
  registerCustomer,
  loginCustomer,
  startGoogleAuth,
  handleGoogleCallback,
  verifyCustomerEmail,
  resendCustomerVerificationEmail,
  logoutCustomer,
  getMe,
} = require('../controllers/customerAuthController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.post('/register', upload.single('profileImage'), registerCustomer);
router.post('/login', loginCustomer);
router.post('/resend-verification', resendCustomerVerificationEmail);
router.get('/google', startGoogleAuth);
router.get('/google/callback', handleGoogleCallback);
router.get('/verify-email', verifyCustomerEmail);
router.post('/logout', isCustomerAuth, loadActiveCustomer, logoutCustomer);
router.get('/me', isCustomerAuth, loadActiveCustomer, getMe);

module.exports = router;
