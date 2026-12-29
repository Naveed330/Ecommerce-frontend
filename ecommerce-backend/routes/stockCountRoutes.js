const express = require('express');

const {
  listStockCounts,
  getStockCount,
  createStockCount,
  startStockCount,
  completeStockCount,
  approveStockCount,
  postStockCount,
  cancelStockCount,
} = require('../controllers/stockCountController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:inventory:read'), listStockCounts);
router.get('/:id', isAuth, requirePermission('app_management:inventory:read'), getStockCount);
router.post('/', isAuth, requirePermission('app_management:inventory:count'), createStockCount);
router.post('/:id/start', isAuth, requirePermission('app_management:inventory:count'), startStockCount);
router.post('/:id/complete', isAuth, requirePermission('app_management:inventory:count'), completeStockCount);
router.post('/:id/approve', isAuth, requirePermission('app_management:inventory:approve'), approveStockCount);
router.post('/:id/post', isAuth, requirePermission('app_management:inventory:post'), postStockCount);
router.post('/:id/cancel', isAuth, requirePermission('app_management:inventory:update'), cancelStockCount);

module.exports = router;
