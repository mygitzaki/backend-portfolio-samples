/**
 * Authentication Middleware
 * Demonstrates JWT authentication and role-based authorization
 */

const jwt = require('jsonwebtoken');

/**
 * Middleware to require authentication
 * Verifies JWT token from Authorization header
 */
function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  
  if (!token) {
    return res.status(401).json({ message: 'Missing token' });
  }
  
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    return next();
  } catch (e) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

/**
 * Middleware to require admin role
 * Must be used after requireAuth
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  
  const userRole = req.user.role || req.user.adminRole;
  
  if (!userRole || (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN')) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  
  next();
}

/**
 * Middleware to require approved creator status
 * Must be used after requireAuth
 */
function requireApprovedCreator(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  
  // Check if user is an approved creator
  if (req.user.applicationStatus !== 'APPROVED') {
    return res.status(403).json({ 
      message: 'Account not approved',
      status: req.user.applicationStatus 
    });
  }
  
  next();
}

module.exports = {
  requireAuth,
  requireAdmin,
  requireApprovedCreator
};

