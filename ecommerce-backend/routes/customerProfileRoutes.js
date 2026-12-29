const express = require('express');

const {
  getCustomerProfile,
  updateCustomerProfile,
} = require('../controllers/customerProfileController');
const { isCustomerAuth, loadActiveCustomer } = require('../middlewares/customerAuthMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/', isCustomerAuth, loadActiveCustomer, getCustomerProfile);
router.put('/', isCustomerAuth, loadActiveCustomer, upload.single('profileImage'), updateCustomerProfile);

module.exports = router;
