const mongoose = require('mongoose');

const StockCount = require('../models/StockCount');
const { applyStockCount } = require('../services/InventoryService');

async function listStockCounts(req, res) {
  try {
    const { status, warehouse, type } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (warehouse && mongoose.isValidObjectId(warehouse)) filter.warehouse = warehouse;
    if (type) filter.type = type;

    const counts = await StockCount.find(filter)
      .populate('warehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('startedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ count: counts.length, counts });
  } catch (error) {
    console.error('List stock counts error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getStockCount(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Count ID must be valid' });
    }

    const count = await StockCount.findById(id)
      .populate('warehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('startedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('postedBy', 'firstName lastName email')
      .lean();

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    return res.status(200).json({ count });
  } catch (error) {
    console.error('Get stock count error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createStockCount(req, res) {
  try {
    const { countNumber, warehouse, items, type, notes } = req.body;

    if (!countNumber || !warehouse || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'countNumber, warehouse, and items are required' });
    }

    if (!mongoose.isValidObjectId(warehouse)) {
      return res.status(400).json({ message: 'warehouse must be a valid Warehouse ID' });
    }

    const count = await StockCount.create({
      countNumber,
      warehouse,
      items,
      type: type || 'FULL',
      notes,
      startedBy: req.user._id,
      status: 'DRAFT',
    });

    return res.status(201).json({
      success: true,
      message: 'Stock count created successfully',
      data: count,
    });
  } catch (error) {
    console.error('Create stock count error:', error);
    return res.status(400).json({ message: error.message || 'Unable to create stock count' });
  }
}

async function startStockCount(req, res) {
  try {
    const { id } = req.params;
    const count = await StockCount.findById(id);

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    if (count.status !== 'DRAFT') {
      return res.status(400).json({ message: 'Only draft stock counts can be started' });
    }

    count.status = 'IN_PROGRESS';
    count.startedAt = count.startedAt || new Date();
    await count.save();

    return res.status(200).json({ success: true, message: 'Stock count started successfully', data: count });
  } catch (error) {
    console.error('Start stock count error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function completeStockCount(req, res) {
  try {
    const { id } = req.params;
    const count = await StockCount.findById(id);

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    if (count.status !== 'IN_PROGRESS') {
      return res.status(400).json({ message: 'Only in-progress stock counts can be completed' });
    }

    count.status = 'COMPLETED';
    count.completedAt = new Date();
    await count.save();

    return res.status(200).json({ success: true, message: 'Stock count completed successfully', data: count });
  } catch (error) {
    console.error('Complete stock count error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function approveStockCount(req, res) {
  try {
    const { id } = req.params;
    const count = await StockCount.findById(id);

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    if (count.status !== 'COMPLETED') {
      return res.status(400).json({ message: 'Only completed stock counts can be approved' });
    }

    count.status = 'APPROVED';
    count.approvedBy = req.user._id;
    count.approvedAt = new Date();
    await count.save();

    return res.status(200).json({ success: true, message: 'Stock count approved successfully', data: count });
  } catch (error) {
    console.error('Approve stock count error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function postStockCount(req, res) {
  try {
    const { id } = req.params;
    const count = await StockCount.findById(id);

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    if (count.status !== 'APPROVED') {
      return res.status(400).json({ message: 'Stock count must be approved before posting' });
    }

    const result = await applyStockCount({
      countId: id,
      postedBy: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Stock count posted successfully',
      data: result,
    });
  } catch (error) {
    console.error('Post stock count error:', error);
    return res.status(400).json({ message: error.message || 'Unable to post stock count' });
  }
}

async function cancelStockCount(req, res) {
  try {
    const { id } = req.params;
    const count = await StockCount.findById(id);

    if (!count) {
      return res.status(404).json({ message: 'Stock count not found' });
    }

    if (count.status === 'POSTED') {
      return res.status(400).json({ message: 'Posted stock counts cannot be cancelled' });
    }

    count.status = 'CANCELLED';
    await count.save();

    return res.status(200).json({ success: true, message: 'Stock count cancelled successfully', data: count });
  } catch (error) {
    console.error('Cancel stock count error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listStockCounts,
  getStockCount,
  createStockCount,
  startStockCount,
  completeStockCount,
  approveStockCount,
  postStockCount,
  cancelStockCount,
};
