/**
 * Event Routes
 *
 * Handles API endpoints related to events, e.g., creating new events.
 */
const express = require('express');
const router = express.Router();
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { getSupabaseClientWithJWT } = require('../config/supabase');

// POST /api/events - Create a new event from extraction data
router.post('/', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user and JWT
  req.user = { sub: 'dev-user-123', email: 'dev@test.com' };
  req.headers.authorization = 'Bearer mock-jwt-token-for-dev';
  next();
} : verifySupabaseAuth, async (req, res) => {
  console.log('[EventRoutes] POST /api/events received with body:', req.body);
  console.log('[EventRoutes] User ID from auth:', req.user?.sub);

  try {
    // Get JWT token from Authorization header for Supabase client
    const authHeader = req.headers.authorization;
    const userJWT = authHeader ? authHeader.split(' ')[1] : null;
    
    if (!userJWT) {
      return res.status(401).json({
        success: false,
        message: 'JWT token is required for RLS operations'
      });
    }
    
    // Create Supabase client with user's JWT for RLS operations
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    console.log('[EventRoutes] Created JWT-authenticated Supabase client for user:', req.user?.sub);
    // Step 1: Validate required fields from EventModel.toBackendFormat()
    const {
      event_title,
      venue,
      event_date,
      event_url,
      source_platform,
      original_price,
      total_price,
      tax_amount, // NEW: tax amount in cents
      fee_amount,
      fee_percentage,
      fee_category,
      section_name,
      row_number,
      seat_numbers,
      ticket_quantity,
      extracted_at
    } = req.body;

    // Validate required fields - allow original_price to be 0 for checkout-only scenarios
    if (!source_platform || total_price === undefined || total_price === null) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: source_platform, total_price'
      });
    }
    
    // Allow original_price to be 0 (for cases where only total price is available like Vivid Seats checkout)
    if (original_price === undefined || original_price === null) {
      return res.status(400).json({
        success: false,
        message: 'Missing required field: original_price (use 0 if not available)'
      });
    }

    // Validate price data - allow original_price = 0 for checkout-only scenarios
    if (original_price < 0 || total_price <= 0 || (original_price > 0 && total_price < original_price)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid price data: prices must be positive and total_price >= original_price (when original_price > 0)'
      });
    }

    // Helper function to parse event date
    const parseEventDate = (dateString) => {
      if (!dateString) return null;
      
      try {
        // Handle formats like "Fri Jun 20 at 8:00pm"
        if (dateString.includes(' at ')) {
          // Extract date and time parts
          const [datePart, timePart] = dateString.split(' at ');
          
          // Parse the date part (e.g., "Fri Jun 20")
          const currentYear = new Date().getFullYear();
          const dateWithYear = `${datePart} ${currentYear}`;
          
          // Parse time part (e.g., "8:00pm")
          let hour = 0;
          let minute = 0;
          
          if (timePart) {
            const timeMatch = timePart.match(/(\d{1,2}):(\d{2})(am|pm)/i);
            if (timeMatch) {
              hour = parseInt(timeMatch[1]);
              minute = parseInt(timeMatch[2]);
              const ampm = timeMatch[3].toLowerCase();
              
              if (ampm === 'pm' && hour !== 12) hour += 12;
              if (ampm === 'am' && hour === 12) hour = 0;
            }
          }
          
          // Create a proper date object
          const parsedDate = new Date(dateWithYear);
          if (!isNaN(parsedDate.getTime())) {
            parsedDate.setHours(hour, minute, 0, 0);
            return parsedDate.toISOString();
          }
        }
        
        // Try to parse as regular date
        const parsedDate = new Date(dateString);
        if (!isNaN(parsedDate.getTime())) {
          return parsedDate.toISOString();
        }
        
        return null;
      } catch (error) {
        console.warn('[EventRoutes] Date parsing error:', error.message);
        return null;
      }
    };

    // Step 2: Prepare data for Supabase insertion
    const eventData = {
      user_id: req.user.sub,
      event_name: event_title || null,
      venue: venue || null,
      event_date: parseEventDate(event_date),
      source_platform,
      ticket_url: event_url || null,
      original_price: original_price ? parseInt(original_price) : null,
      total_price: total_price ? parseInt(total_price) : null,
      tax_amount: tax_amount ? parseInt(tax_amount) : 0, // NEW: tax amount in cents
      created_at: new Date().toISOString()
    };

    console.log('[EventRoutes] Prepared event data for insertion:', eventData);

    // Step 3: Insert into Supabase using JWT-authenticated client for RLS
    let insertedEvent;
    
    if (process.env.NODE_ENV === 'development' && userJWT === 'mock-jwt-token-for-dev') {
      // Development mode - skip database, return mock data
      console.log('[EventRoutes] Development mode: skipping database insertion');
      insertedEvent = {
        id: 'dev-event-' + Date.now(),
        ...eventData,
        created_at: new Date().toISOString()
      };
    } else {
      // Production mode - use real database
      const { data, error } = await userSupabase
        .from('events')
        .insert([eventData])
        .select()
        .single();

      if (error) {
        console.error('[EventRoutes] Supabase insertion error:', error);
        return res.status(500).json({
          success: false,
          message: 'Failed to save event to database',
          error: {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint
          }
        });
      }
      
      insertedEvent = data;
    }

    console.log('[EventRoutes] Event saved successfully:', insertedEvent);

    // Step 4: Calculate fee information for response
    const originalPrice = insertedEvent.original_price || 0;
    const totalPrice = insertedEvent.total_price || 0;
    const feeAmount = totalPrice - originalPrice;
    const feePercentage = originalPrice > 0 ? (feeAmount / originalPrice) * 100 : 0;
    
    let feeCategory = 'Low';
    if (feePercentage >= 25) feeCategory = 'High';
    else if (feePercentage >= 15) feeCategory = 'Medium';

    res.status(201).json({
      success: true,
      message: 'Event tracked successfully',
      event: insertedEvent,
      summary: {
        id: insertedEvent.id,
        title: insertedEvent.event_name,
        platform: insertedEvent.source_platform,
        originalPrice: originalPrice,
        totalPrice: totalPrice,
        feeAmount: feeAmount,
        feePercentage: Math.round(feePercentage * 100) / 100, // Round to 2 decimal places
        feeCategory: feeCategory
      }
    });

  } catch (error) {
    console.error('[EventRoutes] Unexpected error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: {
        name: error.name,
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      }
    });
  }
});

// DELETE /api/events/clear - Clear all events for the authenticated user (for testing)
router.delete('/clear', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user and JWT
  req.user = { sub: 'dev-user-123', email: 'dev@test.com' };
  req.headers.authorization = 'Bearer mock-jwt-token-for-dev';
  next();
} : verifySupabaseAuth, async (req, res) => {
  console.log('[EventRoutes] DELETE /api/events/clear received for user:', req.user?.sub);

  try {
    // Get JWT token from Authorization header for Supabase client
    const authHeader = req.headers.authorization;
    const userJWT = authHeader ? authHeader.split(' ')[1] : null;
    
    if (!userJWT) {
      return res.status(401).json({
        success: false,
        message: 'JWT token is required for RLS operations'
      });
    }
    
    // Create Supabase client with user's JWT for RLS operations
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    console.log('[EventRoutes] Created JWT-authenticated Supabase client for user:', req.user?.sub);

    let deletedCount = 0;
    
    if (process.env.NODE_ENV === 'development' && userJWT === 'mock-jwt-token-for-dev') {
      // Development mode - just return mock success
      console.log('[EventRoutes] Development mode: simulating event deletion');
      deletedCount = 8; // Mock the current count
    } else {
      // Production mode - delete from real database
      const { data, error } = await userSupabase
        .from('events')
        .delete()
        .eq('user_id', req.user.sub)
        .select();

      if (error) {
        console.error('[EventRoutes] Supabase deletion error:', error);
        return res.status(500).json({
          success: false,
          message: 'Failed to clear events from database',
          error: {
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint
          }
        });
      }
      
      deletedCount = data ? data.length : 0;
    }

    console.log(`[EventRoutes] Successfully cleared ${deletedCount} events for user:`, req.user?.sub);

    res.status(200).json({
      success: true,
      message: `Successfully cleared ${deletedCount} events`,
      deletedCount: deletedCount
    });

  } catch (error) {
    console.error('[EventRoutes] Unexpected error during clear:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: {
        name: error.name,
        message: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      }
    });
  }
});

module.exports = router; 