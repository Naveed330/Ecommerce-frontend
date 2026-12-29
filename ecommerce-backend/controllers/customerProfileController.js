const { buildSafeCustomer } = require('../utils/customerAuth');
const Customer = require('../models/Customer');
const { uploadFile, deleteFile } = require('../services/fileUploadService');

async function getCustomerProfile(req, res) {
  return res.status(200).json({
    customer: buildSafeCustomer(req.customer),
  });
}

async function updateCustomerProfile(req, res) {
  let uploadedProfileImage;
  let oldProfileImageKeyToDelete = null;

  try {
    const customer = await Customer.findById(req.customer._id).select('+profileImageKey');
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const {
      firstName,
      lastName,
      phone,
      profileImage,
    } = req.body || {};

    if (firstName !== undefined) {
      customer.firstName = String(firstName || '').trim();
    }

    if (lastName !== undefined) {
      customer.lastName = String(lastName || '').trim();
    }

    if (phone !== undefined) {
      customer.phone = String(phone || '').trim();
    }

    if (req.file) {
      uploadedProfileImage = await uploadFile(req.file, 'customers/profiles');

      if (customer.profileImageKey) {
        oldProfileImageKeyToDelete = customer.profileImageKey;
      }

      customer.profileImage = uploadedProfileImage.url;
      customer.profileImageKey = uploadedProfileImage.key;
    } else if (profileImage !== undefined) {
      const normalizedProfileImage = profileImage ? String(profileImage).trim() : null;

      if (customer.profileImageKey && normalizedProfileImage !== customer.profileImage) {
        oldProfileImageKeyToDelete = customer.profileImageKey;
        customer.profileImageKey = null;
      }

      customer.profileImage = normalizedProfileImage;
    }

    await customer.save();

    if (oldProfileImageKeyToDelete) {
      await deleteFile(oldProfileImageKeyToDelete).catch((cleanupError) => {
        console.error('Customer old profile image cleanup error:', cleanupError);
      });
    }

    return res.status(200).json({
      message: 'Customer profile updated successfully',
      customer: buildSafeCustomer(customer),
    });
  } catch (error) {
    if (uploadedProfileImage?.key) {
      await deleteFile(uploadedProfileImage.key).catch((cleanupError) => {
        console.error('Customer profile image rollback cleanup error:', cleanupError);
      });
    }

    console.error('Update customer profile error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  getCustomerProfile,
  updateCustomerProfile,
};
