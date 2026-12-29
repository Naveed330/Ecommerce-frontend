const express = require('express');

const {
  listBrands,
  listPublicBrands,
  getPublicBrandLanding,
  createBrand,
  getBrand,
  updateBrand,
  softDeleteBrand,
} = require('../controllers/brandController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/public', listPublicBrands);
router.get('/public/:slug', getPublicBrandLanding);
router.get('/', isAuth, requirePermission('app_management:brands:read'), listBrands);
router.post(
  '/',
  isAuth,
  requirePermission('app_management:brands:create'),
  upload.single('logo'),
  createBrand,
);
router.get('/:id', getBrand);
router.put(
  '/:id',
  isAuth,
  requirePermission('app_management:brands:update'),
  upload.single('logo'),
  updateBrand,
);
router.delete('/:id', isAuth, requirePermission('app_management:brands:delete'), softDeleteBrand);

module.exports = router;
