const express = require('express');

const {
  listCollections,
  getCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  setCollectionProducts,
  reorderCollections,
  seedDefaultCollections,
} = require('../controllers/productCollectionController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

// Collections are part of the product catalog, so they reuse the product permissions.
const canRead = [isAuth, requirePermission('app_management:products:read')];
const canCreate = [isAuth, requirePermission('app_management:products:create')];
const canUpdate = [isAuth, requirePermission('app_management:products:update')];
const canDelete = [isAuth, requirePermission('app_management:products:delete')];

router.get('/', ...canRead, listCollections);
router.post('/', ...canCreate, createCollection);
router.post('/seed-defaults', ...canCreate, seedDefaultCollections);
router.put('/reorder', ...canUpdate, reorderCollections);
router.get('/:id', ...canRead, getCollection);
router.patch('/:id', ...canUpdate, updateCollection);
router.put('/:id/products', ...canUpdate, setCollectionProducts);
router.delete('/:id', ...canDelete, deleteCollection);

module.exports = router;
