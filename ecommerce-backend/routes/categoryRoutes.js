const express = require('express');

const {
  listCategories,
  listPublicCategories,
  getPublicCategoryLanding,
  createCategory,
  getCategory,
  updateCategory,
  softDeleteCategory,
} = require('../controllers/categoryController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/public', listPublicCategories);
router.get('/public/:slug', getPublicCategoryLanding);
router.get('/', isAuth, requirePermission('app_management:categories:read'), listCategories);
router.post(
  '/',
  isAuth,
  requirePermission('app_management:categories:create'),
  upload.single('image'),
  createCategory,
);
router.get('/:id', getCategory);
router.put(
  '/:id',
  isAuth,
  requirePermission('app_management:categories:update'),
  upload.single('image'),
  updateCategory,
);
router.delete('/:id', isAuth, requirePermission('app_management:categories:delete'), softDeleteCategory);

module.exports = router;
