const jwt = require('jsonwebtoken');
const User = require('../models/User');

function isAuth(req, res, next) {
  const authorization = req.get('authorization');
  const [scheme, token] = authorization ? authorization.split(' ') : [];

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.auth = payload;
    return next();
  } catch (_error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requirePermission(permissionName) {
  return requireAnyPermission([permissionName]);
}

// Passes when the user's role has at least one of the listed permissions.
function requireAnyPermission(permissionNames) {
  return async (req, res, next) => {
    const user = await User.findById(req.auth.sub).populate({
      path: 'role',
      populate: { path: 'permissions' },
    });

    if (!user || user.status !== 'ACTIVE') {
      return res.status(401).json({ message: 'User is not active' });
    }

    const hasPermission = user.role?.permissions.some(
      (permission) => permissionNames.includes(permission.name),
    );

    if (!hasPermission) {
      return res.status(403).json({ message: 'Permission denied' });
    }

    req.user = user;
    return next();
  };
}

module.exports = { isAuth, requirePermission, requireAnyPermission };