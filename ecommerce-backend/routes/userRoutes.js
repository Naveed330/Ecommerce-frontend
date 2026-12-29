const express = require('express');
const { createUser, listUsers, updateUser, blockUser, softDeleteUser } = require('../controllers/userController');
const { isAuth, requirePermission } = require('../middlewares/authMiddleware');
const upload = require('../middlewares/fileUploadMiddleware');

const router = express.Router();

router.get('/', isAuth, requirePermission('app_management:users:read'), listUsers);
router.post('/', isAuth, requirePermission('app_management:users:create'), upload.single('avatar'), createUser);
router.put('/:id', isAuth, requirePermission('app_management:users:update'), upload.single('avatar'), updateUser);
router.patch('/:id/block', isAuth, requirePermission('app_management:users:update'), blockUser);
router.delete('/:id', isAuth, requirePermission('app_management:users:delete'), softDeleteUser);

module.exports = router;