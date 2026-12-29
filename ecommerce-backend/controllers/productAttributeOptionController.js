const mongoose = require('mongoose');

const ProductAttribute = require('../models/ProductAttribute');
const ProductAttributeOption = require('../models/ProductAttributeOption');

function slugifyValue(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

async function ensureAttributeExists(attributeId) {
  return ProductAttribute.findOne({ _id: attributeId, status: { $ne: 'DELETED' } });
}

async function listAttributeOptions(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Attribute ID must be valid' });
    }

    const attribute = await ensureAttributeExists(id);
    if (!attribute) {
      return res.status(404).json({ message: 'Product attribute not found' });
    }

    const options = await ProductAttributeOption.find({
      attribute: id,
      status: { $ne: 'DELETED' },
    })
      .sort({ sortOrder: 1, label: 1 })
      .lean();

    return res.status(200).json({
      count: options.length,
      options,
    });
  } catch (error) {
    console.error('List product attribute options error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createAttributeOption(req, res) {
  try {
    const { id } = req.params;
    const { label, value, sortOrder = 0, status = 'ACTIVE', metadata = {} } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Attribute ID must be valid' });
    }

    const attribute = await ensureAttributeExists(id);
    if (!attribute) {
      return res.status(404).json({ message: 'Product attribute not found' });
    }

    if (!['select', 'multiselect', 'color'].includes(attribute.type)) {
      return res.status(400).json({ message: 'Options can only be managed for select, multiselect, or color attributes' });
    }

    if (!label || typeof label !== 'string' || !label.trim()) {
      return res.status(400).json({ message: 'Option label is required' });
    }

    if (value !== undefined && (typeof value !== 'string' || !value.trim())) {
      return res.status(400).json({ message: 'Option value must be a non-empty string when provided' });
    }

    if (status && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Option status must be ACTIVE or INACTIVE' });
    }

    const normalizedValue = value ? slugifyValue(value) : slugifyValue(label);
    if (!normalizedValue) {
      return res.status(400).json({ message: 'Option value is invalid' });
    }

    const option = await ProductAttributeOption.create({
      attribute: id,
      label: label.trim(),
      value: normalizedValue,
      sortOrder: Number(sortOrder) || 0,
      status,
      metadata: metadata && typeof metadata === 'object' ? metadata : {},
    });

    await ProductAttribute.findByIdAndUpdate(id, {
      $addToSet: { options: option._id },
    });

    return res.status(201).json({
      message: 'Product attribute option created successfully',
      option,
    });
  } catch (error) {
    console.error('Create product attribute option error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'An option with this value already exists for this attribute' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getAttributeOption(req, res) {
  try {
    const { id, optionId } = req.params;

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(optionId)) {
      return res.status(400).json({ message: 'Attribute ID and option ID must be valid' });
    }

    const option = await ProductAttributeOption.findOne({
      _id: optionId,
      attribute: id,
      status: { $ne: 'DELETED' },
    }).lean();

    if (!option) {
      return res.status(404).json({ message: 'Product attribute option not found' });
    }

    return res.status(200).json({ option });
  } catch (error) {
    console.error('Get product attribute option error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateAttributeOption(req, res) {
  try {
    const { id, optionId } = req.params;
    const { label, value, sortOrder, status, metadata } = req.body;

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(optionId)) {
      return res.status(400).json({ message: 'Attribute ID and option ID must be valid' });
    }

    const option = await ProductAttributeOption.findOne({
      _id: optionId,
      attribute: id,
      status: { $ne: 'DELETED' },
    });

    if (!option) {
      return res.status(404).json({ message: 'Product attribute option not found' });
    }

    if (label !== undefined && (typeof label !== 'string' || !label.trim())) {
      return res.status(400).json({ message: 'Option label must be a non-empty string' });
    }

    if (value !== undefined && (typeof value !== 'string' || !value.trim())) {
      return res.status(400).json({ message: 'Option value must be a non-empty string' });
    }

    if (status !== undefined && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Option status must be ACTIVE or INACTIVE' });
    }

    if (label !== undefined) option.label = label.trim();
    if (value !== undefined) option.value = slugifyValue(value);
    if (sortOrder !== undefined) option.sortOrder = Number(sortOrder) || 0;
    if (status !== undefined) option.status = status;
    if (metadata !== undefined) option.metadata = metadata && typeof metadata === 'object' ? metadata : {};

    await option.save();

    return res.status(200).json({
      message: 'Product attribute option updated successfully',
      option,
    });
  } catch (error) {
    console.error('Update product attribute option error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'An option with this value already exists for this attribute' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function softDeleteAttributeOption(req, res) {
  try {
    const { id, optionId } = req.params;

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(optionId)) {
      return res.status(400).json({ message: 'Attribute ID and option ID must be valid' });
    }

    const option = await ProductAttributeOption.findOne({
      _id: optionId,
      attribute: id,
      status: { $ne: 'DELETED' },
    });

    if (!option) {
      return res.status(404).json({ message: 'Product attribute option not found' });
    }

    option.status = 'DELETED';
    await option.save();

    await ProductAttribute.findByIdAndUpdate(id, {
      $pull: { options: option._id },
    });

    return res.status(200).json({
      message: 'Product attribute option deleted successfully',
      option,
    });
  } catch (error) {
    console.error('Delete product attribute option error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listAttributeOptions,
  createAttributeOption,
  getAttributeOption,
  updateAttributeOption,
  softDeleteAttributeOption,
};
