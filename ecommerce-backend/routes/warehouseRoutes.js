const express = require('express');

const {
  createWarehouse,
  updateWarehouse,
  softDeleteWarehouse,
  getWarehouseDetails,
  listWarehouses,
  listWarehouseUsers,
  addUsersToWarehouse,
  removeUsersFromWarehouse,
} = require('../controllers/warehouseController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:warehouses:read'), listWarehouses);
router.post( '/',isAuth,
  requirePermission('app_management:warehouses:create'),
  upload.fields([{ name: 'image', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]),
  createWarehouse,
);
router.get('/:id', isAuth, requirePermission('app_management:warehouses:read'), getWarehouseDetails);
router.put(
  '/:id',
  isAuth,
  requirePermission('app_management:warehouses:update'),
  upload.fields([{ name: 'image', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }]),
  updateWarehouse,
);
router.delete(
  '/:id',
  isAuth,
  requirePermission('app_management:warehouses:delete'),
  softDeleteWarehouse,
);
router.get('/:id/users', isAuth, requirePermission('app_management:warehouses:read'), listWarehouseUsers);
router.post('/:id/users', isAuth, requirePermission('app_management:warehouses:update'), addUsersToWarehouse);
router.delete('/:id/users', isAuth, requirePermission('app_management:warehouses:update'), removeUsersFromWarehouse);

module.exports = router;