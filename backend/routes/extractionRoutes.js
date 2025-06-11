/**
 * extractionRoutes.js - API Extraction Routes
 * 
 * Handles extraction requests from frontend strategies using official APIs.
 * Provides endpoints for SeatGeek and Ticketmaster API-based extraction.
 */

const express = require('express');
const router = express.Router();
const SeatGeekClient = require('../api_clients/seatgeekClient');
const TicketmasterClient = require('../api_clients/ticketmasterClient');
const StubHubClient = require('../api_clients/stubhubClient');
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');

// Initialize API clients
const seatgeekClient = new SeatGeekClient();
const ticketmasterClient = new TicketmasterClient();
const stubhubClient = new StubHubClient();

/**
 * POST /api/extraction/seatgeek
 * Extract event data using SeatGeek API
 */
router.post('/seatgeek', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { id: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }

    console.log('SeatGeek API extraction request:', { url, userId: req.user?.id });

    // Extract event data using SeatGeek API
    const extractedData = await seatgeekClient.extractFromUrl(url);
    
    if (!extractedData) {
      return res.status(404).json({
        success: false,
        error: 'Could not extract event data from URL'
      });
    }

    // Enhance with additional data if needed
    const enhancedData = await enhanceExtractionData(extractedData, 'seatgeek');

    res.json({
      success: true,
      data: enhancedData,
      source: 'seatgeek_api',
      extractedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('SeatGeek extraction error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/extraction/ticketmaster
 * Extract event data using Ticketmaster API
 */
router.post('/ticketmaster', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { id: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }

    console.log('Ticketmaster API extraction request:', { url, userId: req.user?.id });

    // Extract event data using Ticketmaster API
    const extractedData = await ticketmasterClient.extractFromUrl(url);
    
    if (!extractedData) {
      return res.status(404).json({
        success: false,
        error: 'Could not extract event data from URL'
      });
    }

    // Enhance with additional data if needed
    const enhancedData = await enhanceExtractionData(extractedData, 'ticketmaster');

    res.json({
      success: true,
      data: enhancedData,
      source: 'ticketmaster_api',
      extractedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Ticketmaster extraction error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/extraction/stubhub
 * Extract event data using StubHub API
 */
router.post('/stubhub', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { id: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }

    console.log('StubHub API extraction request:', { url, userId: req.user?.id });

    // Extract event data using StubHub API
    const extractedData = await stubhubClient.extractFromUrl(url);
    
    if (!extractedData) {
      return res.status(404).json({
        success: false,
        error: 'Could not extract event data from URL'
      });
    }

    // Enhance with additional data if needed
    const enhancedData = await enhanceExtractionData(extractedData, 'stubhub');

    res.json({
      success: true,
      data: enhancedData,
      source: 'stubhub_api',
      extractedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('StubHub extraction error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/extraction/status
 * Get status of API clients and extraction capabilities
 */
router.get('/status', async (req, res) => {
  try {
    const seatgeekStatus = seatgeekClient.getStatus();
    const ticketmasterStatus = ticketmasterClient.getStatus();
    const stubhubStatus = stubhubClient.getStatus();

    res.json({
      success: true,
      apis: {
        seatgeek: {
          ...seatgeekStatus,
          name: 'SeatGeek API'
        },
        ticketmaster: {
          ...ticketmasterStatus,
          name: 'Ticketmaster Discovery API'
        },
        stubhub: {
          ...stubhubStatus,
          name: 'StubHub Catalog API'
        }
      },
      server: {
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      }
    });

  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * GET /api/extraction/test
 * Test API connectivity and authentication
 */
router.get('/test', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { id: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  try {
    const tests = {
      seatgeek: {
        configured: seatgeekClient.getStatus().configured,
        canMakeRequest: seatgeekClient.canMakeRequest()
      },
      ticketmaster: {
        configured: ticketmasterClient.getStatus().configured,
        canMakeRequest: ticketmasterClient.canMakeRequest()
      },
      stubhub: {
        configured: stubhubClient.getStatus().configured,
        canMakeRequest: stubhubClient.canMakeRequest()
      }
    };

    const allWorking = Object.values(tests).every(test => 
      test.configured && test.canMakeRequest
    );

    res.json({
      success: true,
      working: allWorking,
      tests,
      user: {
        id: req.user?.id,
        authenticated: true
      }
    });

  } catch (error) {
    console.error('Test endpoint error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * POST /api/extraction/search
 * Search for similar events across platforms
 */
router.post('/search', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { id: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  try {
    const { query, platform, options = {} } = req.body;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required'
      });
    }

    console.log('Event search request:', { query, platform, userId: req.user?.id });

    let results = [];

    // Search on specified platform or all platforms
    if (!platform || platform === 'seatgeek') {
      try {
        const seatgeekResults = await seatgeekClient.searchEvents(query, options);
        results.push(...seatgeekResults.map(event => ({
          ...seatgeekClient.formatEventForExtraction(event),
          source: 'seatgeek_api'
        })));
      } catch (error) {
        console.warn('SeatGeek search failed:', error.message);
      }
    }

    if (!platform || platform === 'ticketmaster') {
      try {
        const ticketmasterResults = await ticketmasterClient.searchEvents(query, options);
        results.push(...ticketmasterResults.map(event => ({
          ...ticketmasterClient.formatEventForExtraction(event),
          source: 'ticketmaster_api'
        })));
      } catch (error) {
        console.warn('Ticketmaster search failed:', error.message);
      }
    }

    // Sort by relevance/score if available
    results.sort((a, b) => {
      const scoreA = a.seatgeekData?.score || a.similarity || 0;
      const scoreB = b.seatgeekData?.score || b.similarity || 0;
      return scoreB - scoreA;
    });

    res.json({
      success: true,
      results: results.slice(0, options.limit || 20),
      total: results.length,
      query,
      searchedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
});

/**
 * Enhance extracted data with additional processing
 * @param {Object} data - Base extracted data
 * @param {string} source - Data source (seatgeek, ticketmaster)
 * @returns {Promise<Object>} Enhanced data
 */
async function enhanceExtractionData(data, source) {
  try {
    // Add source-specific enhancements
    const enhanced = { ...data };

    // Calculate fee information if we have pricing
    if (enhanced.basePrice && enhanced.totalPrice) {
      const feeAmount = enhanced.totalPrice - enhanced.basePrice;
      const feePercentage = (feeAmount / enhanced.basePrice) * 100;
      
      enhanced.fees = {
        amount: feeAmount,
        percentage: Math.round(feePercentage * 100) / 100,
        category: getFeeCategory(feePercentage)
      };
    }

    // Add extraction metadata
    enhanced.extraction = {
      source: source,
      method: 'official_api',
      confidence: 'high',
      extractedAt: new Date().toISOString()
    };

    return enhanced;

  } catch (error) {
    console.error('Data enhancement error:', error);
    return data; // Return original data if enhancement fails
  }
}

/**
 * Categorize fee percentage
 * @param {number} percentage - Fee percentage
 * @returns {string} Fee category
 */
function getFeeCategory(percentage) {
  if (percentage < 15) return 'Low';
  if (percentage <= 25) return 'Medium';
  return 'High';
}

module.exports = router; 