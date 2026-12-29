const express = require('express');

const {
  listStockReservations,
  getStockReservation,
  createStockReservation,
  releaseStockReservation,
  fulfillStockReservation,
  cancelStockReservation,
} = require('../controllers/stockReservationController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:inventory:read'), listStockReservations);
router.get('/:id', isAuth, requirePermission('app_management:inventory:read'), getStockReservation);
router.post('/', isAuth, requirePermission('app_management:inventory:reserve'), createStockReservation);
router.post('/:id/release', isAuth, requirePermission('app_management:inventory:update'), releaseStockReservation);
router.post('/:id/fulfill', isAuth, requirePermission('app_management:inventory:update'), fulfillStockReservation);
router.post('/:id/cancel', isAuth, requirePermission('app_management:inventory:update'), cancelStockReservation);

module.exports = router;
