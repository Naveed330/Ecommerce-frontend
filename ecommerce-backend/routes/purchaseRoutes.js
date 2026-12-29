const express = require('express');

const {
  listPurchaseOrders,
  createPurchaseOrder,
  getPurchaseOrder,
  updatePurchaseOrder,
  placePurchaseOrder,
  cancelPurchaseOrder,
  listGoodsReceipts,
  createGoodsReceipt,
  getGoodsReceipt,
  postGoodsReceipt,
  cancelGoodsReceipt,
} = require('../controllers/purchaseController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/orders', isAuth, requirePermission('app_management:purchases:read'), listPurchaseOrders);
router.post('/orders', isAuth, requirePermission('app_management:purchases:create'), createPurchaseOrder);
router.get('/orders/:id', isAuth, requirePermission('app_management:purchases:read'), getPurchaseOrder);
router.put('/orders/:id', isAuth, requirePermission('app_management:purchases:update'), updatePurchaseOrder);
router.post('/orders/:id/order', isAuth, requirePermission('app_management:purchases:approve'), placePurchaseOrder);
router.post('/orders/:id/cancel', isAuth, requirePermission('app_management:purchases:cancel'), cancelPurchaseOrder);

router.get('/goods-receipts', isAuth, requirePermission('app_management:purchases:read'), listGoodsReceipts);
router.post('/goods-receipts', isAuth, requirePermission('app_management:purchases:create'), createGoodsReceipt);
router.get('/goods-receipts/:id', isAuth, requirePermission('app_management:purchases:read'), getGoodsReceipt);
router.post('/goods-receipts/:id/post', isAuth, requirePermission('app_management:purchases:receive'), postGoodsReceipt);
router.post('/goods-receipts/:id/cancel', isAuth, requirePermission('app_management:purchases:cancel'), cancelGoodsReceipt);

module.exports = router;
