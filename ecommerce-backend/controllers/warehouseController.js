const mongoose = require('mongoose');

const User = require('../models/User');
const UserWarehouse = require('../models/UserWarehouse');
const Warehouse = require('../models/Warehouse');
const { deleteFile, uploadFile } = require('../services/fileUploadService');

function normalizeAddressInput(address) {
  if (address === undefined) {
    return undefined;
  }

  if (address === null || address === '') {
    return {
      addressLine1: '',
      addressLine2: '',
      city: '',
      state: '',
      country: '',
      postalCode: '',
    };
  }

  let parsedAddress = address;

  if (typeof address === 'string') {
    try {
      parsedAddress = JSON.parse(address);
    } catch (_error) {
      return null;
    }
  }

  if (!parsedAddress || typeof parsedAddress !== 'object' || Array.isArray(parsedAddress)) {
    return null;
  }

  return {
    addressLine1: String(parsedAddress.addressLine1 || '').trim(),
    addressLine2: String(parsedAddress.addressLine2 || '').trim(),
    city: String(parsedAddress.city || '').trim(),
    state: String(parsedAddress.state || '').trim(),
    country: String(parsedAddress.country || '').trim(),
    postalCode: String(parsedAddress.postalCode || '').trim(),
  };
}

async function validateUserIds(userIds) {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return false;
  }

  if (userIds.some((id) => !mongoose.isValidObjectId(id))) {
    return false;
  }

  const uniqueUserIds = new Set(userIds.map(String));
  const userCount = await User.countDocuments({ _id: { $in: [...uniqueUserIds] } });
  return userCount === uniqueUserIds.size;
}

async function createWarehouse(req, res) {
  let uploadedImage;
  let uploadedCoverImage;

  try {
    const { name, code, address, phone, status } = req.body;
    const imageFile = req.files?.image?.[0] || null;
    const coverImageFile = req.files?.coverImage?.[0] || null;
    const normalizedAddress = normalizeAddressInput(address);

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Warehouse name is required' });
    }

    if (!code || typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ message: 'Warehouse code is required' });
    }

    if (normalizedAddress === null) {
      return res.status(400).json({ message: 'address must be a valid JSON object' });
    }

    uploadedImage = await uploadFile(imageFile, 'warehouses/images');
    uploadedCoverImage = await uploadFile(coverImageFile, 'warehouses/cover-images');

    const warehouse = await Warehouse.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      address: normalizedAddress,
      phone: phone?.trim() || null,
      status,
      imageUrl: uploadedImage?.url || null,
      imageKey: uploadedImage?.key || null,
      coverImageUrl: uploadedCoverImage?.url || null,
      coverImageKey: uploadedCoverImage?.key || null,
    });

    return res.status(201).json({
      message: 'Warehouse created successfully',
      warehouse,
    });
  } catch (error) {
    console.error('Create warehouse error:', error);

    if (uploadedImage?.key) await deleteFile(uploadedImage.key).catch(() => {});
    if (uploadedCoverImage?.key) await deleteFile(uploadedCoverImage.key).catch(() => {});

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A warehouse with this code already exists' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateWarehouse(req, res) {
  let uploadedImage;
  let uploadedCoverImage;

  try {
    const { id } = req.params;
    const { name, code, address, phone, status } = req.body;
    const imageFile = req.files?.image?.[0] || null;
    const coverImageFile = req.files?.coverImage?.[0] || null;
    const normalizedAddress = normalizeAddressInput(address);

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    const currentWarehouse = await Warehouse.findById(id).select('imageKey coverImageKey');
    if (!currentWarehouse) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      return res.status(400).json({ message: 'Warehouse name must be a non-empty string' });
    }

    if (code !== undefined && (typeof code !== 'string' || !code.trim())) {
      return res.status(400).json({ message: 'Warehouse code must be a non-empty string' });
    }

    if (address !== undefined && normalizedAddress === null) {
      return res.status(400).json({ message: 'address must be a valid JSON object' });
    }

    const update = {};
    if (name !== undefined) update.name = name.trim();
    if (code !== undefined) update.code = code.trim().toUpperCase();
    if (address !== undefined) update.address = normalizedAddress;
    if (phone !== undefined) update.phone = phone?.trim() || null;
    if (status !== undefined) update.status = status;

    uploadedImage = await uploadFile(imageFile, 'warehouses/images');
    if (uploadedImage) {
      update.imageUrl = uploadedImage.url;
      update.imageKey = uploadedImage.key;
    }

    uploadedCoverImage = await uploadFile(coverImageFile, 'warehouses/cover-images');
    if (uploadedCoverImage) {
      update.coverImageUrl = uploadedCoverImage.url;
      update.coverImageKey = uploadedCoverImage.key;
    }

    const warehouse = await Warehouse.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
      runValidators: true,
    }).lean();

    if (uploadedImage && currentWarehouse.imageKey) {
      await deleteFile(currentWarehouse.imageKey).catch((cleanupError) => {
        console.error('Old warehouse image cleanup error:', cleanupError);
      });
    }

    if (uploadedCoverImage && currentWarehouse.coverImageKey) {
      await deleteFile(currentWarehouse.coverImageKey).catch((cleanupError) => {
        console.error('Old warehouse cover image cleanup error:', cleanupError);
      });
    }

    return res.status(200).json({
      message: 'Warehouse updated successfully',
      warehouse,
    });
  } catch (error) {
    console.error('Update warehouse error:', error);

    if (uploadedImage?.key) await deleteFile(uploadedImage.key).catch(() => {});
    if (uploadedCoverImage?.key) await deleteFile(uploadedCoverImage.key).catch(() => {});

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A warehouse with this code already exists' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function softDeleteWarehouse(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    const warehouse = await Warehouse.findById(id);
    if (!warehouse) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    if (warehouse.status === 'DELETED') {
      return res.status(400).json({ message: 'Warehouse is already deleted' });
    }

    warehouse.status = 'DELETED';
    warehouse.deletedAt = new Date();
    await warehouse.save();

    return res.status(200).json({
      message: 'Warehouse deleted successfully',
      warehouse,
    });
  } catch (error) {
    console.error('Soft delete warehouse error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getWarehouseDetails(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    const warehouse = await Warehouse.findOne({ _id: id, status: { $ne: 'DELETED' } }).lean();
    if (!warehouse) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    const assignments = await UserWarehouse.find({ warehouse: id, status: 'ACTIVE' })
      .populate('user', '-password')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      warehouse,
      users: assignments.map((assignment) => assignment.user).filter(Boolean),
      count: assignments.length,
    });
  } catch (error) {
    console.error('Get warehouse details error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listWarehouses(_req, res) {
  try {
    const warehouses = await Warehouse.find({ status: { $ne: 'DELETED' } }).sort({ name: 1 }).lean();
    return res.status(200).json({ count: warehouses.length, warehouses });
  } catch (error) {
    console.error('List warehouses error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listWarehouseUsers(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    if (!(await Warehouse.exists({ _id: id }))) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    const assignments = await UserWarehouse.find({ warehouse: id, status: 'ACTIVE' })
      .populate('user', '-password')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ count: assignments.length, users: assignments });
  } catch (error) {
    console.error('List warehouse users error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function addUsersToWarehouse(req, res) {
  try {
    const { id } = req.params;
    const { userIds } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    if (!(await Warehouse.exists({ _id: id }))) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    if (!(await validateUserIds(userIds))) {
      return res.status(400).json({ message: 'userIds must contain existing valid user IDs' });
    }

    const uniqueUserIds = [...new Set(userIds.map(String))];
    const assignments = await UserWarehouse.bulkWrite(
      uniqueUserIds.map((userId) => ({
        updateOne: {
          filter: { user: userId, warehouse: id },
          update: { $set: { status: 'ACTIVE' } },
          upsert: true,
        },
      })),
    );

    const users = await UserWarehouse.find({ warehouse: id, user: { $in: uniqueUserIds } })
      .populate('user', '-password')
      .lean();

    return res.status(200).json({
      message: 'Users added to warehouse successfully',
      added: assignments.upsertedCount,
      assignments: users,
    });
  } catch (error) {
    console.error('Add users to warehouse error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function removeUsersFromWarehouse(req, res) {
  try {
    const { id } = req.params;
    const { userIds } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Warehouse ID must be valid' });
    }

    if (!(await Warehouse.exists({ _id: id }))) {
      return res.status(404).json({ message: 'Warehouse not found' });
    }

    if (!(await validateUserIds(userIds))) {
      return res.status(400).json({ message: 'userIds must contain existing valid user IDs' });
    }

    const result = await UserWarehouse.deleteMany({
      warehouse: id,
      user: { $in: [...new Set(userIds.map(String))] },
    });

    return res.status(200).json({
      message: 'Users removed from warehouse successfully',
      removed: result.deletedCount,
    });
  } catch (error) {
    console.error('Remove users from warehouse error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  createWarehouse,
  updateWarehouse,
  softDeleteWarehouse,
  getWarehouseDetails,
  listWarehouses,
  listWarehouseUsers,
  addUsersToWarehouse,
  removeUsersFromWarehouse,
};