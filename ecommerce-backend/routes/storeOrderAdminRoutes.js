const express = require('express');

const {
  listStoreOrders,
  getStoreDashboardSummary,
  getStoreOrderAdmin,
  updateStoreOrderStatus,
  markStoreOrderPaid,
} = require('../controllers/storeOrderAdminController');
const { isAuth, requireAnyPermission } = require('../middlewares/authMiddleware');

const router = express.Router();

// Site-settings permissions are accepted too so existing admin roles keep access until the seed is re-run.
const canRead = [isAuth, requireAnyPermission([
  'app_management:orders:read',
  'app_management:orders:update',
  'app_management:site_settings:read',
])];
const canUpdate = [isAuth, requireAnyPermission([
  'app_management:orders:update',
  'app_management:site_settings:update',
])];

router.get('/', ...canRead, listStoreOrders);
router.get('/dashboard/summary', ...canRead, getStoreDashboardSummary);
router.get('/:orderNumber', ...canRead, getStoreOrderAdmin);
router.patch('/:orderNumber/status', ...canUpdate, updateStoreOrderStatus);
router.post('/:orderNumber/mark-paid', ...canUpdate, markStoreOrderPaid);

module.exports = router;
