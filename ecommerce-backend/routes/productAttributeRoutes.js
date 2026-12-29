const express = require('express');

const {
  listProductAttributes,
  createProductAttribute,
  getProductAttribute,
  updateProductAttribute,
  softDeleteProductAttribute,
} = require('../controllers/productAttributeController');
const {
  listAttributeOptions,
  createAttributeOption,
  getAttributeOption,
  updateAttributeOption,
  softDeleteAttributeOption,
} = require('../controllers/productAttributeOptionController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:products:attribute_manage'), listProductAttributes);
router.post('/', isAuth, requirePermission('app_management:products:attribute_manage'), createProductAttribute);
router.get('/:id', isAuth, requirePermission('app_management:products:attribute_manage'), getProductAttribute);
router.put('/:id', isAuth, requirePermission('app_management:products:attribute_manage'), updateProductAttribute);
router.delete('/:id', isAuth, requirePermission('app_management:products:attribute_manage'), softDeleteProductAttribute);

router.get('/:id/options', isAuth, requirePermission('app_management:products:attribute_manage'), listAttributeOptions);
router.post('/:id/options', isAuth, requirePermission('app_management:products:attribute_manage'), createAttributeOption);
router.get('/:id/options/:optionId', isAuth, requirePermission('app_management:products:attribute_manage'), getAttributeOption);
router.put('/:id/options/:optionId', isAuth, requirePermission('app_management:products:attribute_manage'), updateAttributeOption);
router.delete('/:id/options/:optionId', isAuth, requirePermission('app_management:products:attribute_manage'), softDeleteAttributeOption);

module.exports = router;
