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
  origin: [
    'https://seatgeek.com',
    'https://www.seatgeek.com',
    'https://ticketmaster.com',
    'https://www.ticketmaster.com',
    'https://stubhub.com',
    'https://www.stubhub.com',
    'chrome-extension://*', // Allow all Chrome extensions
    'http://localhost:3000', // For development
    'http://127.0.0.1:3000'  // For development
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

// Apply CORS middleware
app.use(cors(corsOptions));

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