const mongoose = require('mongoose');
const StockTransfer = require('../models/StockTransfer');
const { transferStock } = require('../services/InventoryService');

async function listStockTransfers(req, res) {
  try {
    const { status, fromWarehouse, toWarehouse } = req.query;
    const filter = {};

    if (status) filter.status = status;
    if (fromWarehouse && mongoose.isValidObjectId(fromWarehouse)) filter.fromWarehouse = fromWarehouse;
    if (toWarehouse && mongoose.isValidObjectId(toWarehouse)) filter.toWarehouse = toWarehouse;

    const transfers = await StockTransfer.find(filter)
      .populate('fromWarehouse', 'name code')
      .populate('toWarehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('requestedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('completedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({ count: transfers.length, transfers });
  } catch (error) {
    console.error('List stock transfers error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getStockTransfer(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Transfer ID must be valid' });
    }

    const transfer = await StockTransfer.findById(id)
      .populate('fromWarehouse', 'name code')
      .populate('toWarehouse', 'name code')
      .populate({ path: 'items.variant', select: 'sku name product', populate: { path: 'product', select: 'name' } })
      .populate('requestedBy', 'firstName lastName email')
      .populate('approvedBy', 'firstName lastName email')
      .populate('completedBy', 'firstName lastName email')
      .lean();

    if (!transfer) {
      return res.status(404).json({ message: 'Stock transfer not found' });
    }

    return res.status(200).json({ transfer });
  } catch (error) {
    console.error('Get stock transfer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createStockTransfer(req, res) {
  try {
    const { fromWarehouse, toWarehouse, items, notes, metadata } = req.body;

    if (!mongoose.isValidObjectId(fromWarehouse) || !mongoose.isValidObjectId(toWarehouse)) {
      return res.status(400).json({ message: 'fromWarehouse and toWarehouse must be valid Warehouse IDs' });
    }

    if (String(fromWarehouse) === String(toWarehouse)) {
      return res.status(400).json({ message: 'fromWarehouse and toWarehouse must be different' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'items must be a non-empty array' });
    }

    const transfer = await transferStock({
      fromWarehouse,
      toWarehouse,
      items,
      requestedBy: req.user._id,
      notes,
      metadata,
    });

    return res.status(201).json({
      success: true,
      message: 'Stock transferred successfully',
      data: transfer,
    });
  } catch (error) {
    console.error('Create stock transfer error:', error);
    return res.status(400).json({ message: error.message || 'Unable to transfer stock' });
  }
}

async function updateStockTransfer(req, res) {
  try {
    const { id } = req.params;
    const update = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Transfer ID must be valid' });
    }

    const transfer = await StockTransfer.findById(id);
    if (!transfer) {
      return res.status(404).json({ message: 'Stock transfer not found' });
    }

    if (update.status && !['DRAFT', 'PENDING', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED'].includes(update.status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    Object.assign(transfer, update);
    await transfer.save();

    return res.status(200).json({ success: true, message: 'Stock transfer updated successfully', data: transfer });
  } catch (error) {
    console.error('Update stock transfer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function approveStockTransfer(req, res) {
  try {
    const { id } = req.params;
    const transfer = await StockTransfer.findById(id);

    if (!transfer) {
      return res.status(404).json({ message: 'Stock transfer not found' });
    }

    if (transfer.status !== 'PENDING' && transfer.status !== 'DRAFT') {
      return res.status(400).json({ message: 'Transfer can only be approved from DRAFT or PENDING status' });
    }

    transfer.status = 'IN_TRANSIT';
    transfer.approvedBy = req.user._id;
    transfer.requestedAt = transfer.requestedAt || new Date();
    await transfer.save();

    return res.status(200).json({ success: true, message: 'Stock transfer approved successfully', data: transfer });
  } catch (error) {
    console.error('Approve stock transfer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function completeStockTransfer(req, res) {
  try {
    const { id } = req.params;
    const transfer = await StockTransfer.findById(id);

    if (!transfer) {
      return res.status(404).json({ message: 'Stock transfer not found' });
    }

    if (transfer.status !== 'IN_TRANSIT') {
      return res.status(400).json({ message: 'Only in-transit transfers can be completed' });
    }

    transfer.status = 'COMPLETED';
    transfer.completedBy = req.user._id;
    transfer.completedAt = new Date();
    await transfer.save();

    return res.status(200).json({ success: true, message: 'Stock transfer completed successfully', data: transfer });
  } catch (error) {
    console.error('Complete stock transfer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function cancelStockTransfer(req, res) {
  try {
    const { id } = req.params;
    const transfer = await StockTransfer.findById(id);

    if (!transfer) {
      return res.status(404).json({ message: 'Stock transfer not found' });
    }

    if (transfer.status === 'CANCELLED') {
      return res.status(400).json({ message: 'Transfer is already cancelled' });
    }

    transfer.status = 'CANCELLED';
    await transfer.save();

    return res.status(200).json({ success: true, message: 'Stock transfer cancelled successfully', data: transfer });
  } catch (error) {
    console.error('Cancel stock transfer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listStockTransfers,
  getStockTransfer,
  createStockTransfer,
  updateStockTransfer,
  approveStockTransfer,
  completeStockTransfer,
  cancelStockTransfer,
};
