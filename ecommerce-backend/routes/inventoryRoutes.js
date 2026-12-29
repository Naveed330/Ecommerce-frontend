const express = require('express');

const {
  listInventoryBalances,
  getInventoryDashboard,
  getInventoryBalance,
  updateInventoryBalance,
  listInventoryTransactions,
  getInventoryTransaction,
  createInventoryTransaction,
  getInventorySummaryForWarehouse,
} = require('../controllers/inventoryController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/dashboard', isAuth, requirePermission('app_management:inventory:read'), getInventoryDashboard);
router.get('/balances', isAuth, requirePermission('app_management:inventory:read'), listInventoryBalances);
router.get('/balances/:id', isAuth, requirePermission('app_management:inventory:read'), getInventoryBalance);
router.patch('/balances/:id', isAuth, requirePermission('app_management:inventory:update'), updateInventoryBalance);
router.get('/transactions', isAuth, requirePermission('app_management:inventory:read'), listInventoryTransactions);
router.get('/transactions/:id', isAuth, requirePermission('app_management:inventory:read'), getInventoryTransaction);
router.post('/transactions', isAuth, requirePermission('app_management:inventory:adjust'), createInventoryTransaction);
router.get('/warehouses/:warehouseId/summary', isAuth, requirePermission('app_management:inventory:read'), getInventorySummaryForWarehouse);

module.exports = router;
