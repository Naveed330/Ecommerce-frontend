const express = require('express');
const { createRole, listRoles, updateRole, softDeleteRole } = require('../controllers/roleController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:roles:read'), listRoles);
router.post('/', isAuth, requirePermission('app_management:roles:create'), createRole);
router.put('/:id', isAuth, requirePermission('app_management:roles:update'), updateRole);
router.delete('/:id', isAuth, requirePermission('app_management:roles:delete'), softDeleteRole);

module.exports = router;