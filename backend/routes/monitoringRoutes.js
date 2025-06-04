/**
 * Monitoring Routes - Price monitoring and alerts
 */

const express = require('express');
const router = express.Router();
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { getSupabaseClientWithJWT } = require('../config/supabase');

/**
 * POST /api/monitoring/check-prices
 * Check prices for user's tracked events
 */
router.post('/check-prices', verifySupabaseAuth, async (req, res) => {
  try {
    console.log('[MonitoringRoutes] POST /api/monitoring/check-prices received for user:', req.user.sub);
    
    // Get user's events for price checking
    const authHeader = req.headers.authorization;
    const userJWT = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    
    if (!userJWT) {
      return res.status(401).json({ error: 'Missing or invalid authorization token' });
    }
    
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    
    const { data: events, error } = await userSupabase
      .from('events')
      .select('*')
      .eq('user_id', req.user.sub)
      .order('created_at', { ascending: false })
      .limit(10); // Check last 10 events for performance
    
    if (error) {
      console.error('[MonitoringRoutes] Error fetching events:', error);
      return res.status(500).json({ error: 'Failed to fetch events' });
    }
    
    console.log(`[MonitoringRoutes] Found ${events.length} events to check for user`);
    
    // For Phase VII, we'll simulate price changes
    // In a real implementation, this would call external APIs to check current prices
    const priceChanges = [];
    
    for (const event of events) {
      // Simulate random price changes for demo (10% chance)
      if (Math.random() < 0.1) {
        const changeType = Math.random() < 0.7 ? 'decrease' : 'increase';
        const changeAmount = Math.floor(Math.random() * 2000) + 500; // $5-$25 change
        
        const priceChange = {
          eventId: event.id,
          eventName: event.event_name,
          venue: event.venue,
          type: changeType,
          oldPrice: event.total_price,
          newPrice: changeType === 'decrease' 
            ? event.total_price - changeAmount 
            : event.total_price + changeAmount,
          changeAmount: changeAmount,
          changePercentage: ((changeAmount / event.total_price) * 100).toFixed(2)
        };
        
        priceChanges.push(priceChange);
      }
    }
    
    console.log(`[MonitoringRoutes] Found ${priceChanges.length} price changes`);
    
    res.json({
      success: true,
      message: 'Price check completed',
      eventsChecked: events.length,
      priceChanges: priceChanges,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('[MonitoringRoutes] Error in price checking:', error);
    res.status(500).json({ 
      error: 'Internal server error during price check',
      details: error.message 
    });
  }
});

/**
 * GET /api/monitoring/status
 * Get monitoring status and statistics
 */
router.get('/status', verifySupabaseAuth, async (req, res) => {
  try {
    console.log('[MonitoringRoutes] GET /api/monitoring/status received for user:', req.user.sub);
    
    const authHeader = req.headers.authorization;
    const userJWT = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    
    if (!userJWT) {
      return res.status(401).json({ error: 'Missing or invalid authorization token' });
    }
    
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    
    // Get user's events count
    const { count, error } = await userSupabase
      .from('events')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.user.sub);
    
    if (error) {
      console.error('[MonitoringRoutes] Error getting event count:', error);
      return res.status(500).json({ error: 'Failed to get monitoring status' });
    }
    
    res.json({
      success: true,
      data: {
        trackedEvents: count || 0,
        monitoringActive: true,
        lastCheck: new Date().toISOString(),
        checkInterval: '12 hours'
      }
    });
    
  } catch (error) {
    console.error('[MonitoringRoutes] Error getting monitoring status:', error);
    res.status(500).json({ 
      error: 'Internal server error getting monitoring status',
      details: error.message 
    });
  }
});

module.exports = router; 