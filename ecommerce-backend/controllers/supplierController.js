const mongoose = require('mongoose');

const Supplier = require('../models/Supplier');

function normalizeSupplierCode(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function listSuppliers(req, res) {
  try {
    const {
      page = 1,
      limit = 20,
      search = '',
      status,
    } = req.query;

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;

    const filter = {};

    if (status && ['ACTIVE', 'INACTIVE'].includes(status)) {
      filter.status = status;
    }

    const normalizedSearch = String(search || '').trim();
    if (normalizedSearch) {
      filter.$or = [
        { name: { $regex: normalizedSearch, $options: 'i' } },
        { code: { $regex: normalizedSearch, $options: 'i' } },
        { companyName: { $regex: normalizedSearch, $options: 'i' } },
        { email: { $regex: normalizedSearch, $options: 'i' } },
        { phone: { $regex: normalizedSearch, $options: 'i' } },
      ];
    }

    const total = await Supplier.countDocuments(filter);

    const suppliers = await Supplier.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean();

    const totalPages = Math.max(1, Math.ceil(total / safeLimit));

    return res.status(200).json({
      count: suppliers.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      suppliers,
    });
  } catch (error) {
    console.error('List suppliers error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createSupplier(req, res) {
  try {
    const {
      name,
      code,
      companyName = '',
      email = '',
      phone = '',
      taxNumber = '',
      contactPerson = {},
      address = {},
      paymentTerms = '',
      notes = '',
      status = 'ACTIVE',
    } = req.body;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'name is required' });
    }

    const normalizedCode = normalizeSupplierCode(code || name);
    if (!normalizedCode) {
      return res.status(400).json({ message: 'code is required' });
    }

    if (status && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'status must be ACTIVE or INACTIVE' });
    }

    const supplier = await Supplier.create({
      name: name.trim(),
      code: normalizedCode,
      companyName: companyName?.trim?.() || '',
      email: email?.trim?.() || '',
      phone: phone?.trim?.() || '',
      taxNumber: taxNumber?.trim?.() || '',
      contactPerson: {
        name: contactPerson?.name?.trim?.() || '',
        email: contactPerson?.email?.trim?.() || '',
        phone: contactPerson?.phone?.trim?.() || '',
      },
      address: {
        street: address?.street?.trim?.() || '',
        city: address?.city?.trim?.() || '',
        state: address?.state?.trim?.() || '',
        country: address?.country?.trim?.() || '',
        postalCode: address?.postalCode?.trim?.() || '',
      },
      paymentTerms: paymentTerms?.trim?.() || '',
      notes: notes?.trim?.() || '',
      status,
      createdBy: req.user?._id || null,
      updatedBy: req.user?._id || null,
    });

    return res.status(201).json({
      message: 'Supplier created successfully',
      supplier,
    });
  } catch (error) {
    console.error('Create supplier error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'Supplier code already exists' });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  }
}

async function getSupplier(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Supplier ID must be valid' });
    }

    const supplier = await Supplier.findById(id).lean();
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    return res.status(200).json({ supplier });
  } catch (error) {
    console.error('Get supplier error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateSupplier(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Supplier ID must be valid' });
    }

    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    const {
      name,
      code,
      companyName,
      email,
      phone,
      taxNumber,
      contactPerson,
      address,
      paymentTerms,
      notes,
      status,
    } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ message: 'name cannot be empty' });
      }
      supplier.name = String(name).trim();
    }

    if (code !== undefined) {
      const normalizedCode = normalizeSupplierCode(code);
      if (!normalizedCode) {
        return res.status(400).json({ message: 'code cannot be empty' });
      }
      supplier.code = normalizedCode;
    }

    if (status !== undefined) {
      if (!['ACTIVE', 'INACTIVE'].includes(status)) {
        return res.status(400).json({ message: 'status must be ACTIVE or INACTIVE' });
      }
      supplier.status = status;
    }

    if (companyName !== undefined) supplier.companyName = String(companyName || '').trim();
    if (email !== undefined) supplier.email = String(email || '').trim();
    if (phone !== undefined) supplier.phone = String(phone || '').trim();
    if (taxNumber !== undefined) supplier.taxNumber = String(taxNumber || '').trim();
    if (paymentTerms !== undefined) supplier.paymentTerms = String(paymentTerms || '').trim();
    if (notes !== undefined) supplier.notes = String(notes || '').trim();

    if (contactPerson !== undefined && contactPerson && typeof contactPerson === 'object') {
      supplier.contactPerson = {
        name: String(contactPerson.name || '').trim(),
        email: String(contactPerson.email || '').trim(),
        phone: String(contactPerson.phone || '').trim(),
      };
    }

    if (address !== undefined && address && typeof address === 'object') {
      supplier.address = {
        street: String(address.street || '').trim(),
        city: String(address.city || '').trim(),
        state: String(address.state || '').trim(),
        country: String(address.country || '').trim(),
        postalCode: String(address.postalCode || '').trim(),
      };
    }

    supplier.updatedBy = req.user?._id || null;
    await supplier.save();

    return res.status(200).json({
      message: 'Supplier updated successfully',
      supplier,
    });
  } catch (error) {
    console.error('Update supplier error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'Supplier code already exists' });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  }
}

async function softDeleteSupplier(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Supplier ID must be valid' });
    }

    const supplier = await Supplier.findById(id);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    if (supplier.status === 'INACTIVE') {
      return res.status(400).json({ message: 'Supplier is already inactive' });
    }

    supplier.status = 'INACTIVE';
    supplier.updatedBy = req.user?._id || null;
    await supplier.save();

    return res.status(200).json({
      message: 'Supplier deactivated successfully',
      supplier,
    });
  } catch (error) {
    console.error('Deactivate supplier error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listSuppliers,
  createSupplier,
  getSupplier,
  updateSupplier,
  softDeleteSupplier,
};
