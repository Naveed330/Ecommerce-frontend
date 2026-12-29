const express = require('express');

const { listCustomers } = require('../controllers/customerAdminController');
const { isAuth, requireAnyPermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get(
  '/',
  isAuth,
  requireAnyPermission([
    'app_management:customers:read',
    'app_management:users:read',
    'app_management:orders:read',
  ]),
  listCustomers,
);

module.exports = router;
