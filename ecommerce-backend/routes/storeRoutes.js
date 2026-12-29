const express = require('express');

const {
  listStoreProducts,
  getStoreProductBySlug,
  listStoreProductVariants,
  listRelatedProducts,
  listProductReviews,
  upsertProductReview,
  deleteMyProductReview,
} = require('../controllers/storeCatalogController');
const { listStoreCollections, getStoreCollection } = require('../controllers/productCollectionController');
const {
  listMyOrders,
  getMyOrder,
  cancelMyOrder,
  trackOrder,
} = require('../controllers/storeOrderController');
const {
  isCustomerAuth,
  loadActiveCustomer,
  attachOptionalCustomer,
} = require('../middlewares/customerAuthMiddleware');

const router = express.Router();
const customerOnly = [isCustomerAuth, loadActiveCustomer];

router.get('/products', listStoreProducts);
router.get('/collections', listStoreCollections);
router.get('/collections/:key', getStoreCollection);
router.get('/products/:slug', getStoreProductBySlug);
router.get('/products/:productId/variants', listStoreProductVariants);
router.get('/products/:slug/related', listRelatedProducts);
router.get('/products/:slug/reviews', attachOptionalCustomer, listProductReviews);
router.post('/products/:slug/reviews', ...customerOnly, upsertProductReview);
router.delete('/products/:slug/reviews/mine', ...customerOnly, deleteMyProductReview);

router.post('/orders/track', trackOrder);
router.get('/orders/mine', ...customerOnly, listMyOrders);
router.get('/orders/mine/:orderNumber', ...customerOnly, getMyOrder);
router.post('/orders/mine/:orderNumber/cancel', ...customerOnly, cancelMyOrder);

module.exports = router;
