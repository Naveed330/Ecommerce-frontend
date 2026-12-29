const express = require('express');
const { MulterError } = require('multer');

const {
  getPublicLandingPage,
  listSections,
  getSection,
  createSection,
  updateSection,
  deleteSection,
  reorderSections,
  createItem,
  updateItem,
  deleteItem,
  reorderItems,
  seedDefaultSections,
  trackItemClick,
} = require('../controllers/landingPageController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

const canRead = [isAuth, requirePermission('app_management:site_settings:read')];
const canUpdate = [isAuth, requirePermission('app_management:site_settings:update')];
const uploadItemFields = upload.fields([
  { name: 'image', maxCount: 1 },
  { name: 'mobileImage', maxCount: 1 },
  { name: 'secondaryImage', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
  { name: 'backgroundVideo', maxCount: 1 },
]);

const itemUpload = (req, res, next) => {
  uploadItemFields(req, res, (error) => {
    if (error instanceof MulterError) {
      return res.status(400).json({ message: error.message, field: error.field });
    }
    return next(error);
  });
};

router.get('/', getPublicLandingPage);
router.post('/items/:itemId/click', trackItemClick);

router.get('/sections', ...canRead, listSections);
router.post('/sections', ...canUpdate, createSection);
router.put('/sections/reorder', ...canUpdate, reorderSections);
router.post('/sections/seed-defaults', ...canUpdate, seedDefaultSections);
router.get('/sections/:id', ...canRead, getSection);
router.patch('/sections/:id', ...canUpdate, updateSection);
router.delete('/sections/:id', ...canUpdate, deleteSection);

router.post('/sections/:id/items', ...canUpdate, itemUpload, createItem);
router.put('/sections/:id/items/reorder', ...canUpdate, reorderItems);
router.patch('/sections/:id/items/:itemId', ...canUpdate, itemUpload, updateItem);
router.delete('/sections/:id/items/:itemId', ...canUpdate, deleteItem);

module.exports = router;
