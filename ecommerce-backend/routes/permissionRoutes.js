const express = require('express');
const { listPermissions } = require('../controllers/permissionController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:roles:read'), listPermissions);

module.exports = router;