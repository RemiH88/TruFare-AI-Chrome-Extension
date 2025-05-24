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
router.post('/', verifySupabaseAuth, async (req, res) => {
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
      fee_amount,
      fee_percentage,
      fee_category,
      section_name,
      row_number,
      seat_numbers,
      ticket_quantity,
      extracted_at
    } = req.body;

    // Validate required fields
    if (!source_platform || !original_price || !total_price) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: source_platform, original_price, total_price'
      });
    }

    // Validate price data
    if (original_price < 0 || total_price < 0 || total_price < original_price) {
      return res.status(400).json({
        success: false,
        message: 'Invalid price data: prices must be positive and total_price >= original_price'
      });
    }

    // Step 2: Prepare data for Supabase insertion
    const eventData = {
      user_id: req.user.sub,
      event_name: event_title || null,
      venue: venue || null,
      event_date: event_date || null,
      source_platform,
      ticket_url: event_url || null,
      original_price: original_price ? (parseInt(original_price) / 100) : null,
      total_price: total_price ? (parseInt(total_price) / 100) : null,
      created_at: new Date().toISOString()
    };

    console.log('[EventRoutes] Prepared event data for insertion:', eventData);

    // Step 3: Insert into Supabase using JWT-authenticated client for RLS
    const { data: insertedEvent, error } = await userSupabase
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

module.exports = router; 