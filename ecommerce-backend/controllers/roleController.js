const mongoose = require('mongoose');
const Role = require('../models/Role');
const Permission = require('../models/Permission');
const User = require('../models/User');
const { getIO } = require('../socket');

async function validatePermissions(permissions) {
  if (!Array.isArray(permissions) || permissions.some((id) => !mongoose.isValidObjectId(id))) {
    return false;
  }

  const permissionCount = await Permission.countDocuments({ _id: { $in: permissions } });
  return permissionCount === new Set(permissions.map(String)).size;
}

async function createRole(req, res) {
  const { name, permissions = [] } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ message: 'Role name is required' });
  }

  if (!(await validatePermissions(permissions))) {
    return res.status(400).json({ message: 'permissions must be an array of valid IDs' });
  }

  try {
    const role = await Role.create({ name: name.trim(), permissions });
    return res.status(201).json(role);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A role with this name already exists' });
    }
    throw error;
  }
}

async function updateRole(req, res) {
  const { id } = req.params;
  const { name, permissions } = req.body;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid role ID' });
  }

  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return res.status(400).json({ message: 'Role name must be a non-empty string' });
  }

  if (permissions !== undefined && !(await validatePermissions(permissions))) {
    return res.status(400).json({ message: 'permissions must contain existing valid IDs' });
  }

  const update = {};
  if (name !== undefined) update.name = name.trim();
  if (permissions !== undefined) update.permissions = permissions;

  try {
    const role = await Role.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
      runValidators: true,
    }).populate('permissions');

    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    const affectedUsers = await User.find({ role: role._id }).select('_id');
    const io = getIO();
    affectedUsers.forEach((user) => {
      io.to(`user:${user._id}`).emit('permissions:updated', {
        roleId: String(role._id),
        roleName: role.name,
        permissions: role.permissions,
      });
    });

    return res.json({
      message: 'Role updated and affected users notified',
      role,
      affectedUsers: affectedUsers.length,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A role with this name already exists' });
    }
    throw error;
  }
}

async function softDeleteRole(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Role ID must be valid' });
    }

    const role = await Role.findById(id);
    if (!role) {
      return res.status(404).json({ message: 'Role not found' });
    }

    if (role.status === 'DELETED') {
      return res.status(400).json({ message: 'Role is already deleted' });
    }

    role.status = 'DELETED';
    role.deletedAt = new Date();
    await role.save();

    return res.status(200).json({
      message: 'Role deleted successfully',
      role,
    });
  } catch (error) {
    console.error('Soft delete role error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listRoles(_req, res) {
  const roles = await Role.find({ status: { $ne: 'DELETED' } }).populate('permissions').sort({ name: 1 });
  return res.json(roles);
}

module.exports = { createRole, listRoles, updateRole, softDeleteRole };