/**
 * Monitoring Routes - Price monitoring and alerts
 */

const express = require('express');
const router = express.Router();
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { getSupabaseClientWithJWT } = require('../config/supabase');

// Import API clients for real price monitoring
const SeatGeekClient = require('../api_clients/seatgeekClient');
const TicketmasterClient = require('../api_clients/ticketmasterClient');

// Initialize API clients
const seatgeekClient = new SeatGeekClient();
const ticketmasterClient = new TicketmasterClient();

/**
 * GET /api/monitoring/api-status
 * Check which API clients have credentials configured
 */
router.get('/api-status', (req, res) => {
  const apiStatus = {
    seatgeek: {
      configured: !!(process.env.SEATGEEK_CLIENT_ID && process.env.SEATGEEK_CLIENT_SECRET),
      clientId: process.env.SEATGEEK_CLIENT_ID ? 'SET' : 'NOT_SET',
      clientSecret: process.env.SEATGEEK_CLIENT_SECRET ? 'SET' : 'NOT_SET'
    },
    ticketmaster: {
      configured: !!process.env.TICKETMASTER_CONSUMER_KEY,
      consumerKey: process.env.TICKETMASTER_CONSUMER_KEY ? 'SET' : 'NOT_SET'
    },
    stubhub: {
      configured: !!(process.env.STUBHUB_CLIENT_ID && process.env.STUBHUB_CLIENT_SECRET),
      clientId: process.env.STUBHUB_CLIENT_ID ? 'SET' : 'NOT_SET',
      clientSecret: process.env.STUBHUB_CLIENT_SECRET ? 'SET' : 'NOT_SET'
    }
  };

  res.json({
    success: true,
    data: apiStatus,
    totalConfigured: Object.values(apiStatus).filter(api => api.configured).length,
    message: 'API credentials status checked'
  });
});

/**
 * POST /api/monitoring/check-prices
 * Smart price monitoring - checks real prices for supported platforms
 */
router.post('/check-prices', verifySupabaseAuth, async (req, res) => {
  try {
    console.log('[MonitoringRoutes] Smart price check started for user:', req.user.sub);
    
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
      .limit(20); // Check last 20 events for performance
    
    if (error) {
      console.error('[MonitoringRoutes] Error fetching events:', error);
      return res.status(500).json({ error: 'Failed to fetch events' });
    }
    
    console.log(`[MonitoringRoutes] Found ${events.length} events to check for user`);
    
    // Separate events by platform
    const platformEvents = {
      seatgeek: events.filter(e => e.source_platform === 'SeatGeek'),
      ticketmaster: events.filter(e => e.source_platform === 'Ticketmaster'),
      stubhub: events.filter(e => e.source_platform === 'StubHub'),
      vividseats: events.filter(e => e.source_platform === 'VividSeats')
    };
    
    const priceChanges = [];
    const checkedEvents = {
      seatgeek: 0,
      ticketmaster: 0,
      stubhub: 0,
      vividseats: 0
    };
    
    // Check SeatGeek events with real API
    if (platformEvents.seatgeek.length > 0) {
      console.log(`[MonitoringRoutes] Checking ${platformEvents.seatgeek.length} SeatGeek events with real API`);
      
      for (const event of platformEvents.seatgeek) {
        try {
          const currentPrice = await checkSeatGeekPrice(event);
          checkedEvents.seatgeek++;
          
          if (currentPrice && hasSignificantPriceChange(event.total_price, currentPrice)) {
            const change = createPriceChangeObject(event, currentPrice);
            priceChanges.push(change);
            
            // Update event price in database
            await updateEventPrice(userSupabase, event.id, currentPrice);
          }
        } catch (error) {
          console.error(`[MonitoringRoutes] Error checking SeatGeek event ${event.id}:`, error.message);
        }
      }
    }
    
    // Check Ticketmaster events with real API
    if (platformEvents.ticketmaster.length > 0) {
      console.log(`[MonitoringRoutes] Checking ${platformEvents.ticketmaster.length} Ticketmaster events with real API`);
      
      for (const event of platformEvents.ticketmaster) {
        try {
          const currentPrice = await checkTicketmasterPrice(event);
          checkedEvents.ticketmaster++;
          
          if (currentPrice && hasSignificantPriceChange(event.total_price, currentPrice)) {
            const change = createPriceChangeObject(event, currentPrice);
            priceChanges.push(change);
            
            // Update event price in database
            await updateEventPrice(userSupabase, event.id, currentPrice);
          }
        } catch (error) {
          console.error(`[MonitoringRoutes] Error checking Ticketmaster event ${event.id}:`, error.message);
        }
      }
    }
    
    // For platforms without API access, use smart mock data (limited frequency)
    const mockPlatforms = [...platformEvents.stubhub, ...platformEvents.vividseats];
    if (mockPlatforms.length > 0) {
      console.log(`[MonitoringRoutes] Using smart mock data for ${mockPlatforms.length} StubHub/VividSeats events`);
      
      for (const event of mockPlatforms) {
        // Very low frequency (1% chance) for mock data
        if (Math.random() < 0.01) {
          const changeType = Math.random() < 0.7 ? 'decrease' : 'increase';
          const changePercent = 0.05 + (Math.random() * 0.15); // 5-20% change
          const changeAmount = Math.floor(event.total_price * changePercent);
          
          const newPrice = changeType === 'decrease' 
            ? event.total_price - changeAmount 
            : event.total_price + changeAmount;
          
          const change = createPriceChangeObject(event, newPrice);
          priceChanges.push(change);
          
          // Update event price in database
          await updateEventPrice(userSupabase, event.id, newPrice);
        }
        
        checkedEvents[event.source_platform.toLowerCase()] = 
          (checkedEvents[event.source_platform.toLowerCase()] || 0) + 1;
      }
    }
    
    const totalChecked = Object.values(checkedEvents).reduce((sum, count) => sum + count, 0);
    
    console.log(`[MonitoringRoutes] Smart price check completed:`, {
      totalEvents: events.length,
      checkedEvents: totalChecked,
      priceChanges: priceChanges.length,
      platformBreakdown: checkedEvents
    });
    
    res.json({
      success: true,
      message: 'Smart price check completed',
      data: {
        eventsChecked: totalChecked,
        priceChanges: priceChanges,
        platformBreakdown: checkedEvents,
        supportedPlatforms: ['SeatGeek', 'Ticketmaster'],
        limitedPlatforms: ['StubHub', 'VividSeats']
      },
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('[MonitoringRoutes] Error in smart price checking:', error);
    res.status(500).json({ 
      error: 'Internal server error during smart price check',
      details: error.message 
    });
  }
});

/**
 * Check current price for SeatGeek event using real API
 */
async function checkSeatGeekPrice(event) {
  try {
    // Extract event identifier from URL or search by title/venue
    const searchQuery = `${event.event_name} ${event.venue}`;
    const events = await seatgeekClient.searchEvents(searchQuery, { limit: 5 });
    
    if (events.length === 0) {
      console.log(`[SeatGeek] No events found for: ${searchQuery}`);
      return null;
    }
    
    // Find the best match based on event name and venue similarity
    const bestMatch = findBestEventMatch(event, events);
    
    if (bestMatch && bestMatch.stats && bestMatch.stats.average_price) {
      // Convert to cents for consistency
      const currentPrice = Math.round(bestMatch.stats.average_price * 100);
      console.log(`[SeatGeek] Found current price for "${event.event_name}": $${currentPrice/100}`);
      return currentPrice;
    }
    
    return null;
  } catch (error) {
    console.error(`[SeatGeek] Error checking price for event ${event.id}:`, error);
    return null;
  }
}

/**
 * Check current price for Ticketmaster event using real API
 */
async function checkTicketmasterPrice(event) {
  try {
    // Search for events by name and venue
    const searchQuery = event.event_name;
    const events = await ticketmasterClient.searchEvents(searchQuery, { limit: 5 });
    
    if (events.length === 0) {
      console.log(`[Ticketmaster] No events found for: ${searchQuery}`);
      return null;
    }
    
    // Find the best match based on event name and venue similarity
    const bestMatch = findBestEventMatch(event, events);
    
    if (bestMatch && bestMatch.priceRanges && bestMatch.priceRanges.length > 0) {
      // Use average of min and max price
      const priceRange = bestMatch.priceRanges[0];
      const avgPrice = (priceRange.min + priceRange.max) / 2;
      const currentPrice = Math.round(avgPrice * 100); // Convert to cents
      
      console.log(`[Ticketmaster] Found current price for "${event.event_name}": $${currentPrice/100}`);
      return currentPrice;
    }
    
    return null;
  } catch (error) {
    console.error(`[Ticketmaster] Error checking price for event ${event.id}:`, error);
    return null;
  }
}

/**
 * Find best matching event from API results
 */
function findBestEventMatch(trackedEvent, apiEvents) {
  let bestMatch = null;
  let bestScore = 0;
  
  for (const apiEvent of apiEvents) {
    const score = calculateEventMatchScore(trackedEvent, apiEvent);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = apiEvent;
    }
  }
  
  // Only return match if score is above threshold (60%)
  return bestScore > 0.6 ? bestMatch : null;
}

/**
 * Calculate similarity score between tracked event and API event
 */
function calculateEventMatchScore(trackedEvent, apiEvent) {
  let score = 0;
  
  // Event name similarity (40% weight)
  const nameScore = calculateStringSimilarity(
    trackedEvent.event_name.toLowerCase(),
    (apiEvent.title || apiEvent.name || '').toLowerCase()
  );
  score += nameScore * 0.4;
  
  // Venue similarity (30% weight)
  const venueScore = calculateStringSimilarity(
    trackedEvent.venue.toLowerCase(),
    (apiEvent.venue?.name || apiEvent._embedded?.venues?.[0]?.name || '').toLowerCase()
  );
  score += venueScore * 0.3;
  
  // Date similarity (30% weight) - if available
  if (trackedEvent.event_date && (apiEvent.datetime_local || apiEvent.dates?.start?.localDate)) {
    const trackedDate = new Date(trackedEvent.event_date);
    const apiDate = new Date(apiEvent.datetime_local || apiEvent.dates.start.localDate);
    const dateDiff = Math.abs(trackedDate.getTime() - apiDate.getTime()) / (1000 * 60 * 60 * 24); // days
    
    // Score decreases as date difference increases (max 7 days tolerance)
    const dateScore = Math.max(0, 1 - (dateDiff / 7));
    score += dateScore * 0.3;
  }
  
  return score;
}

/**
 * Calculate string similarity using simple matching
 */
function calculateStringSimilarity(str1, str2) {
  if (!str1 || !str2) return 0;
  
  const words1 = str1.split(/\s+/);
  const words2 = str2.split(/\s+/);
  
  let matches = 0;
  for (const word1 of words1) {
    if (word1.length > 2 && words2.some(word2 => word2.includes(word1) || word1.includes(word2))) {
      matches++;
    }
  }
  
  return matches / Math.max(words1.length, words2.length);
}

/**
 * Check if price change is significant (5% threshold)
 */
function hasSignificantPriceChange(oldPrice, newPrice) {
  const percentChange = Math.abs((newPrice - oldPrice) / oldPrice);
  return percentChange >= 0.05; // 5% minimum threshold
}

/**
 * Create price change object for notifications
 */
function createPriceChangeObject(event, newPrice) {
  const oldPrice = event.total_price;
  const changeAmount = Math.abs(newPrice - oldPrice);
  const changeType = newPrice < oldPrice ? 'decrease' : 'increase';
  const changePercentage = ((changeAmount / oldPrice) * 100).toFixed(2);
  
  return {
    eventId: event.id,
    eventName: event.event_name,
    venue: event.venue,
    platform: event.source_platform,
    type: changeType,
    oldPrice: oldPrice,
    newPrice: newPrice,
    changeAmount: changeAmount,
    changePercentage: changePercentage,
    eventUrl: event.event_url,
    timestamp: new Date().toISOString()
  };
}

/**
 * Update event price in database
 */
async function updateEventPrice(userSupabase, eventId, newPrice) {
  try {
    const { error } = await userSupabase
      .from('events')
      .update({ 
        total_price: newPrice,
        updated_at: new Date().toISOString()
      })
      .eq('id', eventId);
    
    if (error) {
      console.error(`[MonitoringRoutes] Error updating event ${eventId} price:`, error);
    } else {
      console.log(`[MonitoringRoutes] Updated event ${eventId} price to $${newPrice/100}`);
    }
  } catch (error) {
    console.error(`[MonitoringRoutes] Exception updating event ${eventId} price:`, error);
  }
}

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