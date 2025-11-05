/**
 * Creator Routes - Express.js API Routes
 * Demonstrates RESTful API design, authentication, and database operations
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPrisma } = require('../utils/prisma');
const { requireAuth, requireApprovedCreator } = require('../middleware/auth');

const router = express.Router();

/**
 * Helper function to sign JWT tokens
 */
function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '7d' });
}

/**
 * POST /signup
 * User registration endpoint
 * Demonstrates: Input validation, password hashing, database operations
 */
router.post('/signup', async (req, res) => {
  try {
    const { firstName, lastName, email, password, phoneNumber, termsAccepted } = req.body;
    
    // Input validation
    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: 'Missing required fields' });
    }
    
    if (!termsAccepted) {
      return res.status(400).json({ message: 'You must accept the terms and conditions' });
    }
    
    const prisma = getPrisma();
    if (!prisma) {
      return res.status(503).json({ message: 'Database not configured' });
    }
    
    // Check if user already exists
    const existingUser = await prisma.creator.findUnique({
      where: { email: email.toLowerCase() }
    });
    
    if (existingUser) {
      return res.status(409).json({ message: 'Email already exists' });
    }
    
    // Hash password
    const hashed = await bcrypt.hash(password, 10);
    
    // Create user
    const creator = await prisma.creator.create({
      data: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        name: `${firstName.trim()} ${lastName.trim()}`,
        email: email.toLowerCase(),
        password: hashed,
        phoneNumber: phoneNumber || null,
        termsAccepted: true,
        termsAcceptedAt: new Date(),
        applicationStatus: 'PENDING',
        isActive: false
      }
    });
    
    // Generate JWT token
    const token = signToken({
      id: creator.id,
      email: creator.email,
      role: 'USER'
    });
    
    res.status(201).json({
      message: 'Account created successfully',
      token,
      user: {
        id: creator.id,
        email: creator.email,
        name: creator.name
      }
    });
    
  } catch (err) {
    console.error('Signup error:', err.message);
    
    // Handle Prisma errors
    if (err.code === 'P2002') {
      return res.status(409).json({ message: 'Email already exists' });
    }
    
    res.status(500).json({
      message: 'Internal server error',
      ...(process.env.NODE_ENV === 'development' && { error: err.message })
    });
  }
});

/**
 * POST /login
 * User authentication endpoint
 * Demonstrates: Password verification, JWT token generation
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }
    
    const prisma = getPrisma();
    const creator = await prisma.creator.findUnique({
      where: { email: email.toLowerCase() }
    });
    
    if (!creator) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Verify password
    const valid = await bcrypt.compare(password, creator.password);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    // Generate JWT token
    const token = signToken({
      id: creator.id,
      email: creator.email,
      role: creator.adminRole || 'USER',
      applicationStatus: creator.applicationStatus
    });
    
    res.json({
      token,
      user: {
        id: creator.id,
        email: creator.email,
        name: creator.name,
        applicationStatus: creator.applicationStatus
      }
    });
    
  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * GET /profile
 * Get authenticated user's profile
 * Demonstrates: Protected routes, database queries
 */
router.get('/profile', requireAuth, async (req, res) => {
  try {
    const prisma = getPrisma();
    const creator = await prisma.creator.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        firstName: true,
        lastName: true,
        applicationStatus: true,
        isActive: true,
        commissionRate: true,
        createdAt: true
      }
    });
    
    if (!creator) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    res.json(creator);
    
  } catch (err) {
    console.error('Profile error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

/**
 * GET /analytics
 * Get creator analytics (requires approved status)
 * Demonstrates: Role-based access, database aggregation
 */
router.get('/analytics', requireAuth, requireApprovedCreator, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const prisma = getPrisma();
    
    // Calculate date range
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();
    
    // Aggregate analytics from database
    const analytics = await prisma.dailyAnalytics.aggregate({
      where: {
        creatorId: req.user.id,
        date: {
          gte: start,
          lte: end
        }
      },
      _sum: {
        clicks: true,
        conversions: true,
        commissionableSales: true,
        commissionEarned: true
      }
    });
    
    res.json({
      period: {
        start: start.toISOString(),
        end: end.toISOString()
      },
      metrics: {
        clicks: analytics._sum.clicks || 0,
        conversions: analytics._sum.conversions || 0,
        sales: Number(analytics._sum.commissionableSales || 0),
        commission: Number(analytics._sum.commissionEarned || 0)
      }
    });
    
  } catch (err) {
    console.error('Analytics error:', err.message);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;

