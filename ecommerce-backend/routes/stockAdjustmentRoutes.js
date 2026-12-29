const express = require('express');

const {
  listStockAdjustments,
  getStockAdjustment,
  createStockAdjustment,
  updateStockAdjustment,
  approveStockAdjustment,
  postStockAdjustment,
  cancelStockAdjustment,
} = require('../controllers/stockAdjustmentController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:inventory:read'), listStockAdjustments);
router.get('/:id', isAuth, requirePermission('app_management:inventory:read'), getStockAdjustment);
router.post('/', isAuth, requirePermission('app_management:inventory:adjust'), createStockAdjustment);
router.put('/:id', isAuth, requirePermission('app_management:inventory:update'), updateStockAdjustment);
router.post('/:id/approve', isAuth, requirePermission('app_management:inventory:approve'), approveStockAdjustment);
router.post('/:id/post', isAuth, requirePermission('app_management:inventory:post'), postStockAdjustment);
router.post('/:id/cancel', isAuth, requirePermission('app_management:inventory:update'), cancelStockAdjustment);

module.exports = router;
