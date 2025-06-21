/**
 * Dashboard Routes
 *
 * Handles API endpoints related to the user dashboard, e.g., fetching summary data.
 */
const express = require('express');
const router = express.Router();
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { getSupabaseClientWithJWT } = require('../config/supabase');

// GET /api/dashboard/summary - Fetch comprehensive dashboard data
router.get('/summary', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { sub: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  console.log('[DashboardRoutes] GET /api/dashboard/summary received for user:', req.user?.sub);

  try {
    // Get JWT token from Authorization header for Supabase client
    const authHeader = req.headers.authorization;
    const userJWT = authHeader ? authHeader.split(' ')[1] : null;
    
    if (!userJWT && process.env.NODE_ENV !== 'development') {
      return res.status(401).json({
        success: false,
        message: 'JWT token is required for RLS operations'
      });
    }
    
    // Create Supabase client with user's JWT for RLS operations (skip in development)
    let userSupabase;
    if (process.env.NODE_ENV === 'development') {
      console.log('[DashboardRoutes] Development mode: skipping Supabase client creation');
      userSupabase = null; // Will be handled in mock data section
    } else {
      userSupabase = getSupabaseClientWithJWT(userJWT);
      console.log('[DashboardRoutes] Created JWT-authenticated Supabase client for user:', req.user?.sub);
    }

    // Step 1: Fetch all events for the authenticated user
    let events;
    
    if (process.env.NODE_ENV === 'development' && req.user.sub === 'dev-user-123') {
      // Development mode - return mock events data
      console.log('[DashboardRoutes] Development mode: using mock events data');
      events = [
        {
          id: 'mock-event-1',
          event_name: 'Taylor Swift - The Eras Tour',
          venue: 'MetLife Stadium',
          event_date: '2024-05-26',
          source_platform: 'SeatGeek',
          ticket_url: 'https://seatgeek.com/taylor-swift-tickets',
          original_price: 14200, // $142.00 in cents
          total_price: 16475,    // $164.75 in cents
          user_id: 'dev-user-123',
          created_at: new Date().toISOString()
        },
        {
          id: 'mock-event-2',
          event_name: 'Lakers vs Warriors',
          venue: 'Crypto.com Arena',
          event_date: '2024-06-15',
          source_platform: 'Ticketmaster',
          ticket_url: 'https://ticketmaster.com/lakers-tickets',
          original_price: 8500,  // $85.00 in cents
          total_price: 10200,    // $102.00 in cents
          user_id: 'dev-user-123',
          created_at: new Date(Date.now() - 86400000).toISOString() // 1 day ago
        }
      ];
    } else {
      // Production mode - fetch from database
      const { data: eventsData, error: eventsError } = await userSupabase
        .from('events')
        .select('*')
        .eq('user_id', req.user.sub)
        .order('created_at', { ascending: false });

      if (eventsError) {
        console.error('[DashboardRoutes] Error fetching events:', eventsError);
        return res.status(500).json({
          success: false,
          message: 'Failed to fetch events from database',
          error: {
            code: eventsError.code,
            message: eventsError.message,
            details: eventsError.details
          }
        });
      }
      
      events = eventsData;
    }

    console.log(`[DashboardRoutes] Fetched ${events?.length || 0} events for user`);

    // Step 2: Process events and calculate fee transparency statistics
    const processedEvents = [];
    let totalFeesRevealed = 0;
    let totalOriginalPrice = 0;
    let totalFinalPrice = 0;
    const platformStats = {};
    const feeCategoryStats = { Low: 0, Medium: 0, High: 0 };

    events.forEach(event => {
      const originalPrice = event.original_price || 0;
      const totalPrice = event.total_price || 0;
      const feeAmount = totalPrice - originalPrice;
      const feePercentage = originalPrice > 0 ? (feeAmount / originalPrice) * 100 : 0;
      

      
      // Determine fee category
      let feeCategory = 'Low';
      if (feePercentage >= 25) feeCategory = 'High';
      else if (feePercentage >= 15) feeCategory = 'Medium';

      // Calculate revealed fees (transparency value)
      const revealedFees = feeAmount;
      totalFeesRevealed += revealedFees;
      totalOriginalPrice += originalPrice;
      totalFinalPrice += totalPrice;

      // Update platform statistics with platform-specific tracking
      const platform = event.source_platform || 'Unknown';
      if (!platformStats[platform]) {
        platformStats[platform] = {
          count: 0,
          totalFeesRevealed: 0,
          averageFeePercentage: 0,
          totalFees: 0,
          totalOriginalPrice: 0  // Track platform-specific original prices
        };
      }
      platformStats[platform].count += 1;
      platformStats[platform].totalFeesRevealed += revealedFees;
      platformStats[platform].totalFees += feeAmount;
      platformStats[platform].totalOriginalPrice += originalPrice;  // Add to platform total

      // Update fee category statistics
      feeCategoryStats[feeCategory] += 1;

      // Process event for response
      processedEvents.push({
        id: event.id,
        eventName: event.event_name,
        venue: event.venue,
        eventDate: event.event_date,
        sourcePlatform: event.source_platform,
        ticketUrl: event.ticket_url,
        originalPrice: originalPrice,
        totalPrice: totalPrice,
        feeAmount: revealedFees,
        feePercentage: Math.round(feePercentage * 100) / 100,
        feeCategory: feeCategory,
        createdAt: event.created_at,
        // Format prices for display (convert from cents to dollars)
        originalPriceFormatted: `$${(originalPrice / 100).toFixed(2)}`,
        totalPriceFormatted: `$${(totalPrice / 100).toFixed(2)}`,
        feeAmountFormatted: `$${(revealedFees / 100).toFixed(2)}`
      });
    });

    // Step 3: Calculate platform-specific averages
    Object.keys(platformStats).forEach(platform => {
      const stats = platformStats[platform];
      // Calculate platform-specific fee percentage using platform's own original prices
      stats.averageFeePercentage = stats.totalOriginalPrice > 0 
        ? Math.round((stats.totalFees / stats.totalOriginalPrice) * 100 * 100) / 100 
        : 0;
      stats.totalFeesRevealedFormatted = `$${(stats.totalFeesRevealed / 100).toFixed(2)}`;
      stats.averageFeePercentageFormatted = `${stats.averageFeePercentage}%`;
    });

    // Step 4: Calculate overall fee transparency statistics
    const totalEvents = events.length;
    const averageFeePercentage = totalOriginalPrice > 0 
      ? Math.round((totalFeesRevealed / totalOriginalPrice) * 100 * 100) / 100 
      : 0;

    // Step 5: Prepare comprehensive response with transparency focus
    const dashboardData = {
      summary: {
        totalEvents,
        totalFeesRevealed: Math.round(totalFeesRevealed * 100) / 100,
        totalFeesRevealedFormatted: `$${(totalFeesRevealed / 100).toFixed(2)}`,
        totalOriginalPrice: Math.round(totalOriginalPrice * 100) / 100,
        totalFinalPrice: Math.round(totalFinalPrice * 100) / 100,
        averageFeePercentage,
        averageFeePercentageFormatted: `${averageFeePercentage}%`
      },
      events: processedEvents,
      statistics: {
        platformBreakdown: platformStats,
        feeCategoryBreakdown: feeCategoryStats,
        recentActivity: processedEvents.slice(0, 5), // Last 5 events
        topPlatforms: Object.entries(platformStats)
          .sort(([,a], [,b]) => b.count - a.count)
          .slice(0, 3)
          .map(([platform, stats]) => ({ platform, ...stats }))
      },
      metadata: {
        lastUpdated: new Date().toISOString(),
        userId: req.user.sub,
        dataVersion: '1.0'
      }
    };

    console.log('[DashboardRoutes] Dashboard data prepared:', {
      totalEvents: dashboardData.summary.totalEvents,
      totalFeesRevealed: dashboardData.summary.totalFeesRevealedFormatted,
      platforms: Object.keys(platformStats)
    });

    res.status(200).json({
      success: true,
      message: 'Dashboard data retrieved successfully',
      data: dashboardData
    });

  } catch (error) {
    console.error('[DashboardRoutes] Unexpected error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching dashboard data',
      error: {
        name: error.name,
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      }
    });
  }
});

module.exports = router; 