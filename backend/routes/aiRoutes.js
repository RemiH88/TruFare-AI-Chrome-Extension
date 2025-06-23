const express = require('express');
const router = express.Router();
const aiService = require('../services/aiService');
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { getSupabaseClientWithJWT } = require('../config/supabase');

// POST /api/ai/interpret - Basic AI interpretation for current event
router.post('/interpret', verifySupabaseAuth, async (req, res) => {
  try {
    const { eventData, requestType = 'basic' } = req.body;
    const userJWT = req.headers.authorization?.split(' ')[1];
    
    if (!eventData) {
      return res.status(400).json({
        success: false,
        error: 'Event data is required'
      });
    }

    // Get user's historical data for comparison
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    const { data: userEvents, error: eventsError } = await userSupabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50); // Last 50 events for analysis

    if (eventsError) {
      console.error('Error fetching user events:', eventsError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch user event history'
      });
    }

    // Prepare current event data with fee percentage calculation
    const currentEvent = {
      ...eventData,
      fee_percentage: eventData.base_price && eventData.total_price 
        ? ((eventData.total_price - eventData.base_price) / eventData.base_price) * 100
        : 0
    };

    // Prepare user context
    const userContext = {
      previousEvents: userEvents || [],
      averageFeePercentage: userEvents?.length > 0 
        ? userEvents
            .filter(event => event.base_price && event.total_price)
            .reduce((sum, event) => {
              const feePercentage = ((event.total_price - event.base_price) / event.base_price) * 100;
              return sum + feePercentage;
            }, 0) / userEvents.filter(event => event.base_price && event.total_price).length
        : null,
      preferredPlatforms: [...new Set(userEvents?.map(event => event.source_platform).filter(Boolean))] || []
    };

    let result;

    // Choose analysis type based on request
    switch (requestType) {
      case 'enhanced':
        result = await aiService.enhancedInterpretation(currentEvent, userContext);
        break;
      case 'comparison':
        result = await aiService.basicFeeComparison(userEvents || [], currentEvent);
        break;
      case 'assessment':
        result = await aiService.simpleValueAssessment(currentEvent, userContext);
        break;
      case 'recommendations':
        result = await aiService.basicRecommendations(currentEvent);
        break;
      default:
        // Basic interpretation combines multiple analyses
        const [comparison, assessment, recommendations] = await Promise.all([
          aiService.basicFeeComparison(userEvents || [], currentEvent),
          aiService.simpleValueAssessment(currentEvent, userContext),
          aiService.basicRecommendations(currentEvent)
        ]);
        
        result = {
          comparison,
          assessment,
          recommendations,
          summary: {
            category: assessment.feeCategory,
            insight: comparison.insight,
            recommendation: assessment.recommendation
          }
        };
    }

    res.json({
      success: true,
      data: {
        interpretation: result,
        eventContext: {
          platform: currentEvent.source_platform,
          feePercentage: currentEvent.fee_percentage?.toFixed(1),
          feeAmount: currentEvent.total_price && currentEvent.base_price 
            ? ((currentEvent.total_price - currentEvent.base_price) / 100).toFixed(2)
            : '0.00'
        },
        userContext: {
          totalEvents: userEvents?.length || 0,
          averageFeePercentage: userContext.averageFeePercentage?.toFixed(1) || 'N/A'
        }
      }
    });

  } catch (error) {
    console.error('Error in AI interpretation:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error during AI analysis',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// POST /api/ai/quick-insight - Quick insight for floating button badge
router.post('/quick-insight', verifySupabaseAuth, async (req, res) => {
  try {
    const { eventData } = req.body;
    
    // Handle both field name formats: base_price/original_price
    const basePrice = eventData.base_price || eventData.original_price;
    const totalPrice = eventData.total_price;
    
    if (!eventData || !basePrice || !totalPrice) {
      return res.status(400).json({
        success: false,
        error: 'Valid event data with pricing is required',
        received: {
          hasEventData: !!eventData,
          hasBasePrice: !!(eventData.base_price || eventData.original_price),
          hasTotalPrice: !!eventData.total_price,
          fields: eventData ? Object.keys(eventData) : []
        }
      });
    }

    // Calculate fee percentage
    const feePercentage = ((totalPrice - basePrice) / basePrice) * 100;
    
    // Generate quick insight
    let badge = "Medium";
    let message = "Fair fees";
    
    if (feePercentage < 15) {
      badge = "Good deal";
      message = "Low fees detected";
    } else if (feePercentage > 25) {
      badge = "High fees";
      message = "Consider alternatives";
    }

    res.json({
      success: true,
      data: {
        badge,
        message,
        feePercentage: feePercentage.toFixed(1),
        category: feePercentage < 15 ? "Low" : feePercentage < 25 ? "Medium" : "High"
      }
    });

  } catch (error) {
    console.error('Error generating quick insight:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate quick insight'
    });
  }
});

// GET /api/ai/user-insights - Get historical insights for dashboard
router.get('/user-insights', verifySupabaseAuth, async (req, res) => {
  try {
    const userJWT = req.headers.authorization?.split(' ')[1];
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    
    // Get user's event history
    const { data: userEvents, error: eventsError } = await userSupabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: false });

    if (eventsError) {
      console.error('Error fetching user events:', eventsError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch user events'
      });
    }

    if (!userEvents || userEvents.length === 0) {
      return res.json({
        success: true,
        data: {
          insights: [],
          summary: "No events tracked yet"
        }
      });
    }

    // Generate insights for user's event history
    const insights = [];
    
    // Platform performance analysis
    const platformStats = {};
    userEvents.forEach(event => {
      if (!event.base_price || !event.total_price) return;
      
      const platform = event.source_platform;
      const feePercentage = ((event.total_price - event.base_price) / event.base_price) * 100;
      
      if (!platformStats[platform]) {
        platformStats[platform] = { fees: [], count: 0 };
      }
      platformStats[platform].fees.push(feePercentage);
      platformStats[platform].count++;
    });

    // Generate platform insights
    Object.entries(platformStats).forEach(([platform, stats]) => {
      if (stats.count > 0) {
        const avgFee = stats.fees.reduce((sum, fee) => sum + fee, 0) / stats.fees.length;
        insights.push({
          type: 'platform_performance',
          platform,
          averageFee: avgFee.toFixed(1),
          eventCount: stats.count,
          message: `${platform}: Average ${avgFee.toFixed(1)}% fees across ${stats.count} events`
        });
      }
    });

    // Overall user insights
    const allFees = userEvents
      .filter(event => event.base_price && event.total_price)
      .map(event => ((event.total_price - event.base_price) / event.base_price) * 100);
    
    if (allFees.length > 0) {
      const averageFee = allFees.reduce((sum, fee) => sum + fee, 0) / allFees.length;
      const totalFeesRevealedOpportunity = userEvents
        .filter(event => event.base_price && event.total_price)
        .reduce((sum, event) => {
          const feePercentage = ((event.total_price - event.base_price) / event.base_price) * 100;
          if (feePercentage > 20) {
            return sum + (event.total_price - event.base_price) * 0.1; // Estimate 10% transparency opportunity  
          }
          return sum;
        }, 0);

      insights.push({
        type: 'user_summary',
        averageFeePercentage: averageFee.toFixed(1),
        totalEvents: userEvents.length,
        potentialFeesRevealed: (totalFeesRevealedOpportunity / 100).toFixed(2),
        message: `Your average fee: ${averageFee.toFixed(1)}% across ${userEvents.length} events`
      });
    }

    res.json({
      success: true,
      data: {
        insights,
        summary: insights.length > 0 
          ? `Generated ${insights.length} insights from your ${userEvents.length} tracked events`
          : "No insights available yet"
      }
    });

  } catch (error) {
    console.error('Error generating user insights:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate user insights'
    });
  }
});

// POST /api/ai/conversation - Handle natural language conversation with Tru
router.post('/conversation', verifySupabaseAuth, async (req, res) => {
  try {
    console.log('[AI Conversation] Processing request for user:', req.user?.sub);
    console.log('[AI Conversation] Question:', req.body.question);
    
    const { question, conversationHistory = [] } = req.body;
    const userId = req.user.sub || req.user.id; // Use 'sub' from JWT, fallback to 'id'
    const userJWT = req.headers.authorization?.split(' ')[1];

    if (!question || typeof question !== 'string') {
      return res.status(400).json({ 
        success: false, 
        message: 'Question is required and must be a string' 
      });
    }

    // Fetch user's events from database using JWT-authenticated client
    console.log('[AI Conversation] Fetching user events for:', userId);
    const userSupabase = getSupabaseClientWithJWT(userJWT);
    const { data: userEvents, error: eventsError } = await userSupabase
      .from('events')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (eventsError) {
      console.error('[AI Conversation] Error fetching events:', eventsError);
      throw eventsError;
    }

    console.log('[AI Conversation] Fetched', userEvents?.length || 0, 'events for analysis');

    // Build user context
    const userContext = {
      userEvents: userEvents || [],
      totalEvents: userEvents?.length || 0
    };

    // Calculate user statistics
    if (userEvents && userEvents.length > 0) {
      const validEvents = userEvents.filter(event => event.base_price && event.total_price);
      
      console.log(`[AI Conversation] User has ${userEvents.length} total events, ${validEvents.length} with valid pricing`);
      
      if (validEvents.length > 0) {
        // Calculate average fee percentage
        const feePercentages = validEvents.map(event => 
          ((event.total_price - event.base_price) / event.base_price) * 100
        );
        userContext.averageFeePercentage = feePercentages.reduce((sum, fee) => sum + fee, 0) / feePercentages.length;
        
        // Calculate total fees paid
        userContext.totalFees = validEvents.reduce((sum, event) => 
          sum + (event.total_price - event.base_price), 0
        );
        
        console.log(`[AI Conversation] Calculated context: ${validEvents.length} events, $${(userContext.totalFees/100).toFixed(2)} total fees, ${userContext.averageFeePercentage.toFixed(1)}% avg fee`);
        
        // Platform statistics
        userContext.platformStats = {};
        validEvents.forEach(event => {
          const platform = event.source_platform;
          userContext.platformStats[platform] = (userContext.platformStats[platform] || 0) + 1;
        });
        
        console.log(`[AI Conversation] Platform breakdown:`, userContext.platformStats);
        
        // Recent trends (last 10 events vs previous 10)
        if (validEvents.length >= 10) {
          const recent10 = validEvents.slice(0, 10);
          const previous10 = validEvents.slice(10, 20);
          
          const recentAvg = recent10.reduce((sum, event) => 
            sum + ((event.total_price - event.base_price) / event.base_price) * 100, 0
          ) / recent10.length;
          
          const previousAvg = previous10.reduce((sum, event) => 
            sum + ((event.total_price - event.base_price) / event.base_price) * 100, 0
          ) / previous10.length;
          
          userContext.recentTrend = {
            recentAverage: recentAvg,
            previousAverage: previousAvg,
            improving: recentAvg < previousAvg
          };
          
          console.log(`[AI Conversation] Trend analysis: Recent ${recentAvg.toFixed(1)}% vs Previous ${previousAvg.toFixed(1)}%`);
        }
        
        // Log some sample events for debugging
        console.log(`[AI Conversation] Sample recent events:`, validEvents.slice(0, 3).map(e => ({
          title: e.event_title,
          platform: e.source_platform,
          basePrice: e.base_price,
          totalPrice: e.total_price,
          fees: e.total_price - e.base_price
        })));
      }
    }

    // Get AI response
    console.log(`[AI Conversation] Final context being passed to AI:`, {
      totalEvents: userContext.totalEvents,
      totalFeesInCents: userContext.totalFees,
      totalFeesInDollars: userContext.totalFees ? (userContext.totalFees/100).toFixed(2) : 'N/A',
      averageFeePercentage: userContext.averageFeePercentage?.toFixed(1) || 'N/A',
      platformCount: Object.keys(userContext.platformStats || {}).length,
      question: question.trim(),
      sampleEvent: userContext.userEvents?.[0] ? {
        title: userContext.userEvents[0].event_title,
        platform: userContext.userEvents[0].source_platform,
        originalPrice: userContext.userEvents[0].original_price,
        totalPrice: userContext.userEvents[0].total_price
      } : 'No events'
    });
    
    const aiResponse = await aiService.handleConversation(question.trim(), {
      ...userContext,
      conversationHistory: conversationHistory // Pass conversation history for better context
    });
    
    // Store conversation in database (optional - for future conversation history)
    // This could be implemented later if we want persistent conversation history
    
    res.json({
      success: true,
      data: {
        response: aiResponse.response,
        type: aiResponse.type,
        timestamp: aiResponse.timestamp,
        context: {
          eventsAnalyzed: userContext.totalEvents,
          averageFee: userContext.averageFeePercentage?.toFixed(1) || 'N/A',
          conversationLength: conversationHistory.length
        },
        suggestions: [
          "Tell me about my fee patterns",
          "Which platform should I use?",
          "How can I save more money?",
          "Explain my recent purchases"
        ]
      }
    });

  } catch (error) {
    console.error('[AI Conversation] Error processing conversation:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to process conversation',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router; 