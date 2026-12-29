const express = require('express');

const {
  listProducts,
  getFeaturedProducts,
  getStorefrontProducts,
  getStorefrontProductById,
  createProduct,
  getProduct,
  updateProduct,
  softDeleteProduct,
} = require('../controllers/productController');
const {
  listProductVariants,
  createProductVariant,
  getProductVariant,
  updateProductVariant,
  softDeleteProductVariant,
} = require('../controllers/productVariantController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:products:read'), listProducts);
router.get('/featured', getFeaturedProducts);
router.get('/storefront', getStorefrontProducts);
router.get('/storefront/:id', getStorefrontProductById);
router.post('/', isAuth, requirePermission('app_management:products:create'), upload.array('images', 20), createProduct);
router.post('/full-setup', isAuth, requirePermission('app_management:products:create'), upload.any(), require('../controllers/productController').createProductWithInventory);
router.get('/:id', isAuth, requirePermission('app_management:products:read'), getProduct);
router.put('/:id', isAuth, requirePermission('app_management:products:update'), upload.any(), updateProduct);
router.delete('/:id', isAuth, requirePermission('app_management:products:delete'), softDeleteProduct);

router.get('/:productId/variants', isAuth, requirePermission('app_management:products:read'), listProductVariants);
router.post('/:productId/variants', isAuth, requirePermission('app_management:products:create'), upload.array('images', 10), createProductVariant);
router.get('/:productId/variants/:id', isAuth, requirePermission('app_management:products:read'), getProductVariant);
router.put('/:productId/variants/:id', isAuth, requirePermission('app_management:products:update'), upload.any(), updateProductVariant);
router.delete('/:productId/variants/:id', isAuth, requirePermission('app_management:products:delete'), softDeleteProductVariant);

module.exports = router;
