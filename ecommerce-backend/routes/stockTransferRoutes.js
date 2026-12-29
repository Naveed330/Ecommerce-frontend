const express = require('express');

const {
  listStockTransfers,
  getStockTransfer,
  createStockTransfer,
  updateStockTransfer,
  approveStockTransfer,
  completeStockTransfer,
  cancelStockTransfer,
} = require('../controllers/stockTransferController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:inventory:read'), listStockTransfers);
router.get('/:id', isAuth, requirePermission('app_management:inventory:read'), getStockTransfer);
router.post('/', isAuth, requirePermission('app_management:inventory:transfer'), createStockTransfer);
router.put('/:id', isAuth, requirePermission('app_management:inventory:update'), updateStockTransfer);
router.post('/:id/approve', isAuth, requirePermission('app_management:inventory:approve'), approveStockTransfer);
router.post('/:id/complete', isAuth, requirePermission('app_management:inventory:update'), completeStockTransfer);
router.post('/:id/cancel', isAuth, requirePermission('app_management:inventory:update'), cancelStockTransfer);

module.exports = router;
