/**
 * Main API Router (Phase VI State)
 *
 * This file aggregates all route modules and exports them for use by the main app.
 */
const express = require('express');
const router = express.Router();

// Import route modules
const eventRoutes = require('./eventRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const authRoutes = require('./authRoutes');
const extractionRoutes = require('./extractionRoutes');

// Mount route modules
router.use('/events', eventRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/auth', authRoutes);
router.use('/extraction', extractionRoutes);

// Example: Basic API endpoint to confirm routes are working (can be removed if not needed alongside specific routes)
// router.get('/', (req, res) => {
//   res.json({ message: 'API is alive!' });
// });

module.exports = router; 