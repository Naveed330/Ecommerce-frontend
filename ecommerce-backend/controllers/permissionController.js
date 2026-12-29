const Permission = require('../models/Permission');

async function listPermissions(_req, res) {
  try {
    const permissions = await Permission.find()
      .select('module submodule action name description')
      .sort({ module: 1, submodule: 1, action: 1 });

    return res.status(200).json({
      count: permissions.length,
      permissions,
    });
  } catch (error) {
    console.error('List permissions error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = { listPermissions };