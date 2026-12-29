const bcrypt = require('bcrypt');
const mongoose = require('mongoose');

const Role = require('../models/Role');
const User = require('../models/User');
const { getIO } = require('../socket');
const { deleteFile, uploadFile } = require('../services/fileUploadService');

const DEFAULT_STATUS = 'ACTIVE';
const isSuperAdminRole = (role) =>
  String(role?.name || '').trim().toLowerCase().replace(/[\s_-]+/g, '') === 'superadmin';

async function createUser(req, res) {
  let uploadedAvatar;

  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      status,
      role,
    } = req.body;

    // =========================================================
    // VALIDATION
    // =========================================================

    if (!firstName || typeof firstName !== 'string' || !firstName.trim()) {
      return res.status(400).json({
        message: 'First name is required',
      });
    }

    if (!lastName || typeof lastName !== 'string' || !lastName.trim()) {
      return res.status(400).json({
        message: 'Last name is required',
      });
    }

    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        message: 'Email is required',
      });
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters',
      });
    }

    // =========================================================
    // NORMALIZE EMAIL
    // =========================================================

    const normalizedEmail = email.trim().toLowerCase();

    // =========================================================
    // VALIDATE ROLE
    // =========================================================

    if (!role) {
      return res.status(400).json({
        message: 'Role is required',
      });
    }

    if (!mongoose.isValidObjectId(role)) {
      return res.status(400).json({
        message: 'Role must be a valid ID',
      });
    }

    const roleExists = await Role.findOne({
      _id: role,
    }).select('name').lean();

    if (!roleExists) {
      return res.status(400).json({
        message: 'The selected role does not exist',
      });
    }

    if (isSuperAdminRole(roleExists) && !isSuperAdminRole(req.user?.role)) {
      return res.status(403).json({ message: 'Only a Super Admin can assign the Super Admin role' });
    }

    // =========================================================
    // CHECK EMAIL
    // =========================================================

    const existingUser = await User.exists({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'A user with this email already exists',
      });
    }

    // =========================================================
    // HASH PASSWORD
    // =========================================================

    const hashedPassword = await bcrypt.hash(password, 12);

    // =========================================================
    // CREATE USER
    // =========================================================

    uploadedAvatar = await uploadFile(req.file, 'users/avatars');

    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      phone: phone?.trim() || null,
      password: hashedPassword,
      status: status || DEFAULT_STATUS,
      role,
      avatarUrl: uploadedAvatar?.url || null,
      avatarKey: uploadedAvatar?.key || null,
    });

    // =========================================================
    // RESPONSE
    // =========================================================

    const responseUser = await User.findById(user._id)
      .select('-password')
      .populate({
        path: 'role',
        select: 'name permissions',
      })
      .lean();

    return res.status(201).json({
      message: 'User created successfully',
      user: responseUser,
    });
  } catch (error) {
    console.error('Create user error:', error);

    // MongoDB duplicate key
    if (error.code === 11000) {
      if (uploadedAvatar?.key) await deleteFile(uploadedAvatar.key).catch(() => {});
      return res.status(409).json({
        message: 'A user with this email already exists',
      });
    }

    if (uploadedAvatar?.key) await deleteFile(uploadedAvatar.key).catch(() => {});

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
}


// =============================================================
// LIST USERS
// =============================================================
async function listUsers(req, res) {
  try {
    const users = await User.find({ status: { $ne: 'DELETED' } })
      .select('-password')
      .populate({
        path: 'role',
        select: 'name permissions',
      })
      .sort({
        createdAt: -1,
      })
      .lean();

    return res.status(200).json({
      count: users.length,
      users,
    });
  } catch (error) {
    console.error('List users error:', error);

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
}

async function blockUser(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'User ID must be valid' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.status === 'DELETED') {
      return res.status(400).json({ message: 'Deleted users cannot be blocked' });
    }

    if (user.status === 'BLOCKED') {
      return res.status(400).json({ message: 'User is already blocked' });
    }

    user.status = 'BLOCKED';
    await user.save();

    return res.status(200).json({
      message: 'User blocked successfully',
      user: {
        ...user.toObject(),
        password: undefined,
      },
    });
  } catch (error) {
    console.error('Block user error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function softDeleteUser(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'User ID must be valid' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.status === 'DELETED') {
      return res.status(400).json({ message: 'User is already deleted' });
    }

    user.status = 'DELETED';
    user.deletedAt = new Date();
    await user.save();

    return res.status(200).json({
      message: 'User deleted successfully',
      user: {
        ...user.toObject(),
        password: undefined,
      },
    });
  } catch (error) {
    console.error('Soft delete user error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// =============================================================
// UPDATE USER
// =============================================================

async function updateUser(req, res) {
  let uploadedAvatar;

  try {
    const { id } = req.params;
    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      status,
      role,
    } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'User ID must be valid' });
    }

    if (firstName !== undefined && (typeof firstName !== 'string' || !firstName.trim())) {
      return res.status(400).json({ message: 'First name must be a non-empty string' });
    }

    if (lastName !== undefined && (typeof lastName !== 'string' || !lastName.trim())) {
      return res.status(400).json({ message: 'Last name must be a non-empty string' });
    }

    if (email !== undefined && (typeof email !== 'string' || !email.trim())) {
      return res.status(400).json({ message: 'Email must be a non-empty string' });
    }

    if (password !== undefined && (typeof password !== 'string' || password.length < 8)) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }

    if (role !== undefined) {
      if (!mongoose.isValidObjectId(role)) {
        return res.status(400).json({ message: 'Role must be a valid ID' });
      }

      if (!(await Role.exists({ _id: role }))) {
        return res.status(400).json({ message: 'The selected role does not exist' });
      }
    }

    const currentUser = await User.findById(id).select('email role avatarKey').populate('role', 'name');
    if (!currentUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const canEditEmailAndRole = isSuperAdminRole(req.user?.role);
    const emailChanged = email !== undefined && email.trim().toLowerCase() !== currentUser.email;
    const roleChanged = role !== undefined && String(currentUser.role?._id || '') !== String(role);
    if (!canEditEmailAndRole && (emailChanged || roleChanged)) {
      return res.status(403).json({ message: 'Only a Super Admin can change email or role' });
    }
    if (!canEditEmailAndRole && isSuperAdminRole(currentUser.role) && password !== undefined) {
      return res.status(403).json({ message: 'Only a Super Admin can change a Super Admin password' });
    }

    const update = {};
    if (firstName !== undefined) update.firstName = firstName.trim();
    if (lastName !== undefined) update.lastName = lastName.trim();
    if (email !== undefined) update.email = email.trim().toLowerCase();
    if (phone !== undefined) update.phone = phone?.trim() || null;
    if (status !== undefined) update.status = status;
    if (role !== undefined) update.role = role;
    if (password !== undefined) update.password = await bcrypt.hash(password, 12);

    if (update.email && update.email !== currentUser.email) {
      const emailExists = await User.exists({
        email: update.email,
        _id: { $ne: id },
      });

      if (emailExists) {
        return res.status(409).json({ message: 'A user with this email already exists' });
      }
    }

    uploadedAvatar = await uploadFile(req.file, 'users/avatars');
    if (uploadedAvatar) {
      update.avatarUrl = uploadedAvatar.url;
      update.avatarKey = uploadedAvatar.key;
    }

    const updatedUser = await User.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
      runValidators: true,
    })
      .select('-password')
      .populate({
        path: 'role',
        select: 'name permissions',
        populate: {
          path: 'permissions',
          select: 'module submodule action name description',
        },
      })
      .lean();

    if (roleChanged) {
      getIO().to(`user:${id}`).emit('permissions:updated', {
        userId: id,
        role: updatedUser.role,
        permissions: updatedUser.role?.permissions || [],
      });
    }

    if (uploadedAvatar && currentUser.avatarKey) {
      await deleteFile(currentUser.avatarKey).catch((cleanupError) => {
        console.error('Old avatar cleanup error:', cleanupError);
      });
    }

    return res.status(200).json({
      message: 'User updated successfully',
      user: updatedUser,
    });
  } catch (error) {
    console.error('Update user error:', error);

    if (error.code === 11000) {
      if (uploadedAvatar?.key) await deleteFile(uploadedAvatar.key).catch(() => {});
      return res.status(409).json({ message: 'A user with this email already exists' });
    }

    if (uploadedAvatar?.key) await deleteFile(uploadedAvatar.key).catch(() => {});

    return res.status(500).json({ message: 'Internal server error' });
  }
}


module.exports = {
  createUser,
  listUsers,
  updateUser,
  blockUser,
  softDeleteUser,
};
