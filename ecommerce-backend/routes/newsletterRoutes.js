const express = require('express');

const { subscribe, listSubscribers, deleteSubscriber } = require('../controllers/newsletterController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/subscribe', subscribe);
router.get('/subscribers', isAuth, requirePermission('app_management:site_settings:read'), listSubscribers);
router.delete('/subscribers/:id', isAuth, requirePermission('app_management:site_settings:update'), deleteSubscriber);

module.exports = router;
