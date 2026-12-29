const express = require('express');

const {
  getPublicWebsiteSettings,
  getWebsiteSettings,
  updateWebsiteSettings,
  createHomepageItem,
  updateHomepageItem,
  deleteHomepageItem,
  createHomepageHeroVideo,
  updateHomepageHeroVideo,
  deleteHomepageHeroVideo,
} = require('../controllers/siteSettingsController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

const setHomepageItemCollection = (collection) => (req, _res, next) => {
  req.params.collection = collection;
  next();
};
const requireSettingsUpdate = [
  isAuth,
  requirePermission('app_management:site_settings:update'),
];

function registerHomepageItemRoutes(path, collection, fileField) {
  const fileFieldAliases = {
    'hero-sections': ['heroImage'],
    'tagline-items': ['image', 'taglineItemIcons'],
    'top-banners': ['topBannerImages'],
  };
  const acceptedFileNames = [fileField, ...(fileFieldAliases[collection] || [])];
  if (collection === 'hero-sections') acceptedFileNames.push('video', 'heroVideo');
  const parseUpload = (maxCount) => [
    upload.fields(acceptedFileNames.map((name) => ({
      name,
      maxCount: name === 'video' || name === 'heroVideo' ? 1 : maxCount,
    }))),
    (req, res, next) => {
      const usedFileFields = Object.entries(req.files || {}).filter(([, files]) => files.length);
      const videoFiles = [...(req.files?.video || []), ...(req.files?.heroVideo || [])];
      const imageFields = collection === 'hero-sections'
        ? [fileField, ...(fileFieldAliases[collection] || [])]
        : acceptedFileNames;
      const imageFiles = imageFields.flatMap((name) => req.files?.[name] || []);

      if (usedFileFields.length > 1 && !(videoFiles.length && imageFiles.length === 0)) {
        return res.status(400).json({
          message: `Use only one upload field per request: ${imageFields.join(' or ')} or video`,
        });
      }

      if (videoFiles.length && imageFiles.length) {
        return res.status(400).json({ message: 'Upload hero images or one hero video, not both in the same request' });
      }

      if (videoFiles.length > 1) {
        return res.status(400).json({ message: 'Upload only one hero video' });
      }

      const uploadedFiles = videoFiles.length ? videoFiles : imageFiles;
      if (uploadedFiles.length > maxCount) {
        return res.status(400).json({ message: `Upload no more than ${maxCount} file(s)` });
      }

      req.files = uploadedFiles;
      req.file = uploadedFiles[0];
      req.isHeroVideoUpload = videoFiles.length === 1;
      return next();
    },
  ];

  router.post(
    path,
    ...requireSettingsUpdate,
    setHomepageItemCollection(collection),
    ...parseUpload(collection === 'hero-sections' ? 10 : 1),
    (req, res, next) => {
      if (collection === 'hero-sections' && req.isHeroVideoUpload) {
        return createHomepageHeroVideo(req, res, next);
      }
      return createHomepageItem(req, res, next);
    },
  );
  router.patch(
    `${path}/:itemId`,
    ...requireSettingsUpdate,
    setHomepageItemCollection(collection),
    ...parseUpload(1),
    updateHomepageItem,
  );
  router.delete(
    `${path}/:itemId`,
    ...requireSettingsUpdate,
    setHomepageItemCollection(collection),
    deleteHomepageItem,
  );
}

const replaceHeroVideoUpload = [
  upload.fields([
    { name: 'video', maxCount: 1 },
    { name: 'heroVideo', maxCount: 1 },
  ]),
  (req, res, next) => {
    const videos = [...(req.files?.video || []), ...(req.files?.heroVideo || [])];
    if (videos.length !== 1) {
      return res.status(400).json({ message: 'Upload exactly one video using the video field' });
    }
    req.file = videos[0];
    return next();
  },
];

router.get('/public', getPublicWebsiteSettings);
router.get('/', isAuth,
  requirePermission('app_management:site_settings:read'),
  getWebsiteSettings);
router.put(
  '/',
  isAuth,
  requirePermission('app_management:site_settings:update'),
  upload.fields([
    { name: 'logo', maxCount: 1 },
    { name: 'favicon', maxCount: 1 },
    { name: 'heroImage', maxCount: 10 },
    { name: 'discountBannerImage', maxCount: 1 },
    { name: 'topBannerImages', maxCount: 10 },
    { name: 'taglineItemIcons', maxCount: 20 },
  ]),
  updateWebsiteSettings,
);

registerHomepageItemRoutes('/homepage/hero-sections', 'hero-sections', 'image');
registerHomepageItemRoutes('/homepage/tagline-items', 'tagline-items', 'icon');
registerHomepageItemRoutes('/homepage/top-banners', 'top-banners', 'image');

router.patch(
  '/homepage/hero-sections',
  ...requireSettingsUpdate,
  ...replaceHeroVideoUpload,
  updateHomepageHeroVideo,
);
router.delete(
  '/homepage/hero-sections',
  ...requireSettingsUpdate,
  deleteHomepageHeroVideo,
);

module.exports = router;
