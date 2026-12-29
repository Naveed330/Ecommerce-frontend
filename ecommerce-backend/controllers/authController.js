
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const User = require('../models/User');

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return process.env.JWT_SECRET;
}

async function login(req, res) {
  try {
    const { email, password } = req.body;

    // =========================================================
    // VALIDATION
    // =========================================================

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // =========================================================
    // FIND USER
    // =========================================================

    const user = await User.findOne({
      email: normalizedEmail,
    })
      .select('+password')
      .populate({
        path: 'role',
        populate: {
          path: 'permissions',
          select: 'module submodule action name description',
        },
      });

    // =========================================================
    // AUTHENTICATION
    // =========================================================

    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }

    // =========================================================
    // ACCOUNT STATUS
    // =========================================================

    if (user.status !== 'ACTIVE') {
      return res.status(403).json({
        message: `User is ${user.status.toLowerCase()}`,
      });
    }

    // =========================================================
    // ROLE VALIDATION
    // =========================================================

    if (!user.role) {
      return res.status(403).json({
        message: 'User does not have an assigned role',
      });
    }

    // =========================================================
    // UPDATE LAST LOGIN
    // =========================================================

    user.lastLoginAt = new Date();

    await user.save();

    // =========================================================
    // CREATE JWT
    // =========================================================

    const token = jwt.sign(
      {
        sub: String(user._id),
      },
      getJwtSecret(),
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '1d',
      }
    );

    // =========================================================
    // PERMISSIONS
    // =========================================================

    const permissions = user.role.permissions || [];

    // =========================================================
    // RESPONSE USER
    // =========================================================

    const responseUser = {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      status: user.status,
      role: {
        id: user.role._id,
        name: user.role.name,
      },
      lastLoginAt: user.lastLoginAt,
    };

    // =========================================================
    // RESPONSE
    // =========================================================

    return res.status(200).json({
      message: 'Login successful',

      token,

      user: responseUser,

      permissions,
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      message: 'Internal server error',
    });
  }
}

module.exports = {
  login,
};
