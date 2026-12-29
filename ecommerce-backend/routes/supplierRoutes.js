const express = require('express');

const {
  listSuppliers,
  createSupplier,
  getSupplier,
  updateSupplier,
  softDeleteSupplier,
} = require('../controllers/supplierController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:suppliers:read'), listSuppliers);
router.post('/', isAuth, requirePermission('app_management:suppliers:create'), createSupplier);
router.get('/:id', isAuth, requirePermission('app_management:suppliers:read'), getSupplier);
router.put('/:id', isAuth, requirePermission('app_management:suppliers:update'), updateSupplier);
router.delete('/:id', isAuth, requirePermission('app_management:suppliers:delete'), softDeleteSupplier);

module.exports = router;
