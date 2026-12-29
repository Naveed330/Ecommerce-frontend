const mongoose = require('mongoose');

const CustomerAddress = require('../models/CustomerAddress');

function validateAddressPayload(payload = {}) {
  const requiredFields = ['addressLine1', 'city', 'country', 'postalCode'];
  for (const field of requiredFields) {
    if (!payload[field] || !String(payload[field]).trim()) {
      return `${field} is required`;
    }
  }

  if (payload.type && !['SHIPPING', 'BILLING', 'BOTH'].includes(payload.type)) {
    return 'type must be SHIPPING, BILLING, or BOTH';
  }

  return null;
}

async function unsetDefaultsIfNeeded(customerId, addressIdToKeep, { shipping, billing }) {
  const updateOps = [];

  if (shipping) {
    updateOps.push(
      CustomerAddress.updateMany(
        {
          customer: customerId,
          _id: { $ne: addressIdToKeep },
          isDefaultShipping: true,
        },
        {
          $set: { isDefaultShipping: false },
        }
      )
    );
  }

  if (billing) {
    updateOps.push(
      CustomerAddress.updateMany(
        {
          customer: customerId,
          _id: { $ne: addressIdToKeep },
          isDefaultBilling: true,
        },
        {
          $set: { isDefaultBilling: false },
        }
      )
    );
  }

  if (updateOps.length) {
    await Promise.all(updateOps);
  }
}

async function createCustomerAddress(req, res) {
  try {
    const validationError = validateAddressPayload(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const payload = {
      customer: req.customer._id,
      firstName: String(req.body.firstName || '').trim(),
      lastName: String(req.body.lastName || '').trim(),
      company: String(req.body.company || '').trim(),
      addressLine1: String(req.body.addressLine1 || '').trim(),
      addressLine2: String(req.body.addressLine2 || '').trim(),
      city: String(req.body.city || '').trim(),
      state: String(req.body.state || '').trim(),
      country: String(req.body.country || '').trim(),
      postalCode: String(req.body.postalCode || '').trim(),
      phone: String(req.body.phone || '').trim(),
      type: req.body.type || 'SHIPPING',
      isDefaultShipping: Boolean(req.body.isDefaultShipping),
      isDefaultBilling: Boolean(req.body.isDefaultBilling),
    };

    if (payload.isDefaultShipping || payload.isDefaultBilling) {
      await unsetDefaultsIfNeeded(req.customer._id, null, {
        shipping: payload.isDefaultShipping,
        billing: payload.isDefaultBilling,
      });
    }

    const address = await CustomerAddress.create(payload);

    return res.status(201).json({
      message: 'Customer address created successfully',
      address,
    });
  } catch (error) {
    console.error('Create customer address error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listCustomerAddresses(req, res) {
  try {
    const addresses = await CustomerAddress.find({ customer: req.customer._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    console.error('List customer addresses error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateCustomerAddress(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Address ID must be valid' });
    }

    const address = await CustomerAddress.findOne({ _id: id, customer: req.customer._id });
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    const updatableFields = [
      'firstName',
      'lastName',
      'company',
      'addressLine1',
      'addressLine2',
      'city',
      'state',
      'country',
      'postalCode',
      'phone',
      'type',
      'isDefaultShipping',
      'isDefaultBilling',
    ];

    for (const field of updatableFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        if (field === 'isDefaultShipping' || field === 'isDefaultBilling') {
          address[field] = Boolean(req.body[field]);
        } else if (field === 'type') {
          if (!['SHIPPING', 'BILLING', 'BOTH'].includes(req.body.type)) {
            return res.status(400).json({ message: 'type must be SHIPPING, BILLING, or BOTH' });
          }
          address.type = req.body.type;
        } else {
          address[field] = String(req.body[field] || '').trim();
        }
      }
    }

    const validationError = validateAddressPayload(address.toObject());
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    if (address.isDefaultShipping || address.isDefaultBilling) {
      await unsetDefaultsIfNeeded(req.customer._id, address._id, {
        shipping: address.isDefaultShipping,
        billing: address.isDefaultBilling,
      });
    }

    await address.save();

    return res.status(200).json({
      message: 'Customer address updated successfully',
      address,
    });
  } catch (error) {
    console.error('Update customer address error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function deleteCustomerAddress(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Address ID must be valid' });
    }

    const deleted = await CustomerAddress.findOneAndDelete({
      _id: id,
      customer: req.customer._id,
    });

    if (!deleted) {
      return res.status(404).json({ message: 'Address not found' });
    }

    return res.status(200).json({ message: 'Customer address deleted successfully' });
  } catch (error) {
    console.error('Delete customer address error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  createCustomerAddress,
  listCustomerAddresses,
  updateCustomerAddress,
  deleteCustomerAddress,
};
