const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabase'); // Assuming you might need supabase client for other things, or to get JWT secret if not directly from env

/**
 * Middleware to verify Supabase JWT.
 * Expects the JWT in the Authorization header as 'Bearer <token>'.
 * If valid, attaches the decoded user information to req.user.
 * Otherwise, sends a 401 or 403 response.
 */
const verifySupabaseAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication token required.' });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Malformed token.' });
  }

  try {
    // Ensure SUPABASE_JWT_SECRET is loaded from your .env file
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;
    if (!jwtSecret) {
      console.error('SUPABASE_JWT_SECRET is not set in environment variables.');
      return res.status(500).json({ message: 'Server configuration error.' });
    }

    const decoded = jwt.verify(token, jwtSecret);
    
    // The decoded token should contain user details, including 'sub' (user ID) and 'email'
    // You might want to fetch the full user from Supabase here if needed,
    // or just pass the decoded token's payload.
    // For now, let's assume decoded contains what we need, especially user ID (sub).
    req.user = decoded; // e.g., req.user.sub will be the Supabase user ID

    next();
  } catch (error) {
    console.error('JWT verification error:', error.message);
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Token expired.' });
    }
    if (error.name === 'JsonWebTokenError') {
      return res.status(403).json({ message: 'Invalid token.' });
    }
    return res.status(500).json({ message: 'Failed to authenticate token.' });
  }
};

module.exports = verifySupabaseAuth; 