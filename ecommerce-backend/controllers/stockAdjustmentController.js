const mongoose = require('mongoose');

const StockAdjustment = require('../models/StockAdjustment');
const { adjustStock } = require('../services/InventoryService');

async function listStockAdjustments(req, res) {
  try {
    const { status, warehouse } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (warehouse && mongoose.isValidObjectId(warehouse)) filter.warehouse = warehouse;

    const adjustments = await StockAdjustment.find(filter)
      .populate('warehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('createdBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ count: adjustments.length, adjustments });
  } catch (error) {
    console.error('List stock adjustments error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getStockAdjustment(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Adjustment ID must be valid' });
    }

    const adjustment = await StockAdjustment.findById(id)
      .populate('warehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('createdBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .lean();

    if (!adjustment) {
      return res.status(404).json({ message: 'Stock adjustment not found' });
    }

    return res.status(200).json({ adjustment });
  } catch (error) {
    console.error('Get stock adjustment error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createStockAdjustment(req, res) {
  try {
    const { adjustmentNumber, warehouse, items, reason, notes } = req.body;

    if (!adjustmentNumber || !warehouse || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'adjustmentNumber, warehouse, and items are required' });
    }

    if (!mongoose.isValidObjectId(warehouse)) {
      return res.status(400).json({ message: 'warehouse must be a valid Warehouse ID' });
    }

    const adjustment = await StockAdjustment.create({
      adjustmentNumber,
      warehouse,
      items,
      reason,
      notes,
      createdBy: req.user._id,
      status: 'DRAFT',
    });

    return res.status(201).json({
      success: true,
      message: 'Stock adjustment draft created successfully',
      data: adjustment,
    });
  } catch (error) {
    console.error('Create stock adjustment error:', error);
    return res.status(400).json({ message: error.message || 'Unable to create adjustment' });
  }
}

async function updateStockAdjustment(req, res) {
  try {
    const { id } = req.params;
    const update = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Adjustment ID must be valid' });
    }

    const adjustment = await StockAdjustment.findById(id);
    if (!adjustment) {
      return res.status(404).json({ message: 'Stock adjustment not found' });
    }

    if (!['DRAFT', 'PENDING'].includes(adjustment.status)) {
      return res.status(400).json({ message: 'Only draft or pending adjustments can be changed' });
    }

    for (const field of ['warehouse', 'items', 'reason', 'notes']) {
      if (Object.prototype.hasOwnProperty.call(update, field)) adjustment[field] = update[field];
    }
    await adjustment.save();

    return res.status(200).json({ success: true, message: 'Stock adjustment updated successfully', data: adjustment });
  } catch (error) {
    console.error('Update stock adjustment error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function approveStockAdjustment(req, res) {
  try {
    const { id } = req.params;
    const adjustment = await StockAdjustment.findById(id);

    if (!adjustment) {
      return res.status(404).json({ message: 'Stock adjustment not found' });
    }

    if (!['DRAFT', 'PENDING'].includes(adjustment.status)) {
      return res.status(400).json({ message: 'Only draft or pending adjustments can be approved' });
    }

    adjustment.status = 'APPROVED';
    adjustment.approvedBy = req.user._id;
    adjustment.approvedAt = new Date();
    await adjustment.save();

    return res.status(200).json({ success: true, message: 'Stock adjustment approved successfully', data: adjustment });
  } catch (error) {
    console.error('Approve stock adjustment error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function postStockAdjustment(req, res) {
  try {
    const { id } = req.params;
    const adjustment = await StockAdjustment.findById(id);

    if (!adjustment) {
      return res.status(404).json({ message: 'Stock adjustment not found' });
    }

    if (adjustment.status !== 'APPROVED') {
      return res.status(400).json({ message: 'Adjustment must be approved before posting' });
    }

    const result = await adjustStock({
      adjustment,
      postedBy: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Stock adjustment posted successfully',
      data: result,
    });
  } catch (error) {
    console.error('Post stock adjustment error:', error);
    return res.status(400).json({ message: error.message || 'Unable to post adjustment' });
  }
}

async function cancelStockAdjustment(req, res) {
  try {
    const { id } = req.params;
    const adjustment = await StockAdjustment.findById(id);

    if (!adjustment) {
      return res.status(404).json({ message: 'Stock adjustment not found' });
    }

    if (['POSTED', 'CANCELLED'].includes(adjustment.status)) {
      return res.status(400).json({ message: 'Posted or cancelled adjustments cannot be cancelled' });
    }

    adjustment.status = 'CANCELLED';
    await adjustment.save();

    return res.status(200).json({ success: true, message: 'Stock adjustment cancelled successfully', data: adjustment });
  } catch (error) {
    console.error('Cancel stock adjustment error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listStockAdjustments,
  getStockAdjustment,
  createStockAdjustment,
  updateStockAdjustment,
  approveStockAdjustment,
  postStockAdjustment,
  cancelStockAdjustment,
};
