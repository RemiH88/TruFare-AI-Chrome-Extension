/**
 * TruFare AI Chrome Extension Backend Server
 */

// Load environment variables from .env file
require('dotenv').config();

// Validate environment variables
const validateEnv = require('./utils/validateEnv');
try {
  validateEnv();
  console.log('✅ Environment variables validated successfully');
} catch (error) {
  console.error('❌ Environment validation error:', error.message);
  process.exit(1); // Exit with error code
}

const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

// CORS configuration for Chrome extension
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Allow all chrome-extension origins
    if (origin.startsWith('chrome-extension://')) {
      return callback(null, true);
    }
    
    // Allow specific web origins
    const allowedOrigins = [
      'https://seatgeek.com',
      'https://www.seatgeek.com',
      'https://ticketmaster.com',
      'https://www.ticketmaster.com',
      'https://checkout.ticketmaster.com',
      'https://vividseats.com',
      'https://www.vividseats.com',
      'https://stubhub.com',
      'https://www.stubhub.com',
      'https://checkout.stubhub.com',
      'http://localhost:3000',
      'http://127.0.0.1:3000'
    ];
    
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    // Log rejected origins for debugging
    console.log('🚫 CORS rejected origin:', origin);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  preflightContinue: false,
  optionsSuccessStatus: 200
};

// Apply CORS middleware
app.use(cors(corsOptions));

// Additional CORS handling for preflight requests
app.use((req, res, next) => {
  // Handle preflight requests explicitly
  if (req.method === 'OPTIONS') {
    res.header('Access-Control-Allow-Origin', req.headers.origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.header('Access-Control-Allow-Credentials', 'true');
    return res.status(200).end();
  }
  next();
});

// Middleware for parsing JSON bodies
app.use(express.json());

// Import main API router
const apiRoutes = require('./routes'); // Assumes routes/index.js

// Mount API routes under /api prefix
app.use('/api', apiRoutes);

// Import error handling middleware
const { errorHandler } = require('./middleware/errorHandler');

// Basic route for testing
app.get('/', (req, res) => {
  res.json({ message: 'TruFare API is running' });
});

// Use error handling middleware (must be defined after all other app.use() and routes calls)
app.use(errorHandler);

// Start the server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
}); 