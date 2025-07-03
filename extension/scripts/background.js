/**
 * TruFare Chrome Extension Background Script (Phase VI State)
 * 
 * Handles:
 * - Authentication state management
 * - Message passing between content scripts and popup
 * - Extraction result processing and API communication
 */

import { getSharedMessage, sharedData } from './shared/sharedModule.js';
import { supabase } from './shared/supabaseClient.js';

// Import notification service
import NotificationService from './services/notificationService.js';

// Initialize notification service
let notificationService;
try {
  notificationService = new NotificationService();
  console.log('🔔 Notification service initialized');
} catch (error) {
  console.warn('⚠️ Could not initialize notification service:', error);
}

// Constants
const TRUFARE_AUTH_STATUS_KEY = 'trufareAuthStatus';

console.log('🚀 TruFare Background Script loaded');
console.log('📦 Shared module test:', getSharedMessage());

// Extension startup handlers are defined at the bottom with price monitoring

/**
 * Initialize authentication status
 */
async function initializeAuthStatus() {
  try {
    console.log('🔐 Initializing auth status...');
    
    // Get existing auth status first to preserve accessToken
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const existingAuth = result[TRUFARE_AUTH_STATUS_KEY] || {};
    
    // Get current Supabase session
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) {
      console.error('❌ Error getting Supabase session:', error);
    }

    // 🔑 CRITICAL FIX: Preserve existing auth status when no Supabase session
    // Chrome extensions don't maintain persistent Supabase sessions across reloads
    let authStatus;
    
    if (session) {
      // Fresh session available - use it
      authStatus = {
        isAuthenticated: true,
        userId: session.user?.id || null,
        email: session.user?.email || null,
        accessToken: session.access_token,
        expiresAt: session.expires_at,
        lastChecked: new Date().toISOString()
      };
    } else if (existingAuth.accessToken && existingAuth.isAuthenticated) {
      // No session but we have stored auth - preserve it
      console.log('🔄 No Supabase session found, preserving existing auth status');
      authStatus = {
        ...existingAuth,
        lastChecked: new Date().toISOString()
      };
    } else {
      // No session and no stored auth - user not authenticated
      authStatus = {
        isAuthenticated: false,
        userId: null,
        email: null,
        accessToken: null,
        expiresAt: null,
        lastChecked: new Date().toISOString()
      };
    }

    // Store auth status
    await setAuthStatus(authStatus);
    console.log('✅ Auth status initialized:', authStatus);

  } catch (error) {
    console.error('❌ Error initializing auth status:', error);
  }
}

/**
 * Set authentication status in storage
 */
async function setAuthStatus(authStatus) {
  try {
    await chrome.storage.local.set({ [TRUFARE_AUTH_STATUS_KEY]: authStatus });
    console.log('💾 Auth status stored:', authStatus);
  } catch (error) {
    console.error('❌ Error storing auth status:', error);
  }
}

/**
 * Listen to Supabase auth changes
 */
supabase.auth.onAuthStateChange(async (event, session) => {
  console.log('🔐 Supabase auth state changed:', event);
  
  // 🔑 CRITICAL: Don't override existing auth if we have a valid accessToken and this is just an INITIAL_SESSION
  if (event === 'INITIAL_SESSION' && !session) {
    console.log('🚫 Ignoring INITIAL_SESSION with no session - checking if we have existing auth...');
    
    // Check if we already have valid auth status stored
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const existingAuth = result[TRUFARE_AUTH_STATUS_KEY];
    
    if (existingAuth?.accessToken && existingAuth?.isAuthenticated) {
      console.log('✅ Existing valid auth found - preserving it instead of overriding');
      return; // Don't override existing valid auth
    }
  }
  
  const authStatus = {
    isAuthenticated: !!session,
    userId: session?.user?.id || null,
    email: session?.user?.email || null,
    lastChecked: new Date().toISOString()
  };

  await setAuthStatus(authStatus);
});

/**
 * Message Listener for content scripts and popup
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 Background script received message:', message.type);

  switch (message.type) {
    case 'ANNOUNCE_PLATFORM':
      handlePlatformAnnouncement(message, sender, sendResponse);
      break;
      
    case 'EXTRACTION_RESULT':
      handleExtractionResult(message, sender, sendResponse);
      break;
      
    case 'TRIGGER_SMART_PRICE_CHECK':
      handleSmartPriceCheck(message, sender, sendResponse);
      break;
      
    case 'GET_NOTIFICATIONS':
      handleGetNotifications(message, sender, sendResponse);
      break;
      
    default:
      console.log('⚠️ Unknown message type:', message.type);
  }

  // Return true to indicate we will send a response asynchronously
  return true;
});

/**
 * Handle platform announcement from content script
 */
function handlePlatformAnnouncement(message, sender, sendResponse) {
  console.log('🏢 Platform announced:', message.platform, 'on', message.url);
  sendResponse({ 
    success: true, 
    message: `Platform ${message.platform} acknowledged` 
  });
}

/**
 * Handle extraction result from content script
 */
async function handleExtractionResult(message, sender, sendResponse) {
  try {
    console.log('📊 Processing extraction result for:', message.data.eventTitle);

    // Step 1: Validate backend format data
    if (!message.data) {
      throw new Error('No extraction data received');
    }

    // Step 2: Get user authentication status and access token
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const authStatus = result[TRUFARE_AUTH_STATUS_KEY];

    if (!authStatus?.isAuthenticated) {
      throw new Error('User not authenticated');
    }

    // Step 3: Get access token from auth status (set by dashboard)
    const accessToken = authStatus.accessToken;
    
    if (!accessToken) {
      throw new Error('No access token available - please refresh dashboard');
    }

    // Step 4: Use already converted backend format data
    const backendData = message.data;
    console.log('📤 Sending event data to backend:', backendData);

    // Step 5: Send to backend API
          const response = await fetch('https://trufare-ai-chrome-extension-production.up.railway.app/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(backendData)
    });

    if (!response.ok) {
      const errorData = await response.json();
      
      // Special handling for tracking limit error
      if (errorData.code === 'TRACKING_LIMIT_REACHED') {
        console.warn('🚫 Tracking limit reached:', errorData.message);
        sendResponse({
          success: false,
          error: errorData.message,
          code: 'TRACKING_LIMIT_REACHED',
          currentCount: errorData.currentCount,
          limit: errorData.limit,
          message: `Tracking limit reached! You can track up to ${errorData.limit} events. Please untrack some events to add new ones.`
        });
        return;
      }
      
      throw new Error(`Backend API error: ${errorData.message || response.statusText}`);
    }

    const responseData = await response.json();
    console.log('✅ Event saved successfully:', responseData);

    // Step 6: Get AI insights for the event
    let aiInsights = null;
    try {
      console.log('🧠 Attempting to get AI insights...');
      console.log('🔑 Using access token:', accessToken ? `${accessToken.substring(0, 20)}...` : 'null');
      console.log('📦 Event data for AI:', backendData);
      
              const aiResponse = await fetch('https://trufare-ai-chrome-extension-production.up.railway.app/api/ai/quick-insight', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`
        },
        body: JSON.stringify({ eventData: backendData })
      });

      console.log('📊 AI API response status:', aiResponse.status);
      console.log('📋 AI API response headers:', Object.fromEntries(aiResponse.headers.entries()));

      if (aiResponse.ok) {
        const aiData = await aiResponse.json();
        aiInsights = aiData.data;
        console.log('✅ AI insights generated successfully:', aiInsights);

        // Send insight notification if available
        if (notificationService && aiInsights) {
          await notificationService.notifyInsight(
            `${aiInsights.badge}: ${aiInsights.message}`,
            message.eventModel || message.data
          );
        }
      } else {
        const errorData = await aiResponse.json();
        console.warn('⚠️ AI API returned error:', aiResponse.status, errorData);
        
        // Generate fallback insights based on fee percentage
        const feePercentage = backendData.fee_percentage || 0;
        aiInsights = {
          badge: feePercentage > 25 ? 'High' : feePercentage > 15 ? 'Medium' : 'Low',
          message: `${feePercentage.toFixed(1)}% fees - ${
            feePercentage > 25 ? 'Consider other options' :
            feePercentage > 15 ? 'Average for this platform' : 'Good deal!'
          }`,
          category: feePercentage > 25 ? 'high' : feePercentage > 15 ? 'medium' : 'low',
          confidence: 0.7,
          fallback: true
        };
        console.log('🔄 Generated fallback AI insights:', aiInsights);
      }
    } catch (aiError) {
      console.error('❌ AI insights network error:', aiError);
      
      // Generate fallback insights on network error
      const feePercentage = backendData.fee_percentage || 0;
      aiInsights = {
        badge: feePercentage > 25 ? 'High' : feePercentage > 15 ? 'Medium' : 'Low',
        message: `${feePercentage.toFixed(1)}% fees - ${
          feePercentage > 25 ? 'Consider other options' :
          feePercentage > 15 ? 'Average for this platform' : 'Good deal!'
        }`,
        category: feePercentage > 25 ? 'high' : feePercentage > 15 ? 'medium' : 'low',
        confidence: 0.5,
        fallback: true,
        error: aiError.message
      };
      console.log('🔄 Generated fallback AI insights due to error:', aiInsights);
    }

    // Step 7: Create event summary for UI feedback
    const eventSummary = {
      title: backendData.event_title || 'Event',
      feeCategory: backendData.fee_category || 'Unknown',
      savings: (backendData.fee_amount || 0) / 100, // Convert from cents to dollars
      totalPrice: (backendData.total_price || 0) / 100,
      basePrice: (backendData.original_price || 0) / 100
    };

    // Step 8: Send success response with event summary and AI insights
    sendResponse({
      success: true,
      data: responseData,
      eventSummary: eventSummary,
      aiInsights: aiInsights,
      message: 'Event tracked successfully'
    });

  } catch (error) {
    console.error('❌ Error processing extraction result:', error);
    sendResponse({
      success: false,
      error: error.message,
      message: 'Failed to save event data'
    });
  }
}

/**
 * Handle smart price check trigger from dashboard (SeatGeek & Ticketmaster only)
 */
async function handleSmartPriceCheck(message, sender, sendResponse) {
  try {
    console.log('🔍 Smart price check triggered from dashboard (SeatGeek & Ticketmaster)');
    
    // Get user authentication status
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
    
    if (!authStatus?.isAuthenticated || !authStatus?.accessToken) {
      throw new Error('User not authenticated');
    }
    
    // Call backend smart price monitoring endpoint
    const response = await fetch('https://trufare-ai-chrome-extension-production.up.railway.app/api/monitoring/check-prices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authStatus.accessToken}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Smart price check completed:', data);
      
      // Process any price changes and send notifications
      if (data.data.priceChanges && data.data.priceChanges.length > 0) {
        for (const change of data.data.priceChanges) {
          await sendPriceChangeNotification(change);
        }
      }
      
      sendResponse({
        success: true,
        message: 'Smart price check completed successfully',
        data: {
          checkedEvents: data.data.eventsChecked,
          priceChanges: data.data.priceChanges || [],
          supportedPlatforms: data.data.supportedPlatforms,
          platformBreakdown: data.data.platformBreakdown
        }
      });
      
    } else {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Smart price check failed');
    }
    
  } catch (error) {
    console.error('❌ Error in smart price check:', error);
    sendResponse({
      success: false,
      error: error.message,
      message: 'Smart price check failed'
    });
  }
}

/**
 * Handle notification test request from dashboard
 */
async function handleGetNotifications(message, sender, sendResponse) {
  try {
    console.log('🔔 Notification test triggered from dashboard');
    
    if (!notificationService) {
      throw new Error('Notification service not initialized');
    }
    
    // Save original preferences for debugging
    const originalPrefs = { ...notificationService.userPreferences };
    console.log('📋 Current notification preferences:', originalPrefs);
    
    // Check what's blocking notifications
    const currentHour = new Date().getHours();
    const isQuietTime = notificationService.isQuietHours();
    const dailyCount = notificationService.dailyNotificationCount;
    const maxDaily = notificationService.userPreferences.maxDailyNotifications;
    
    console.log('🕐 Current hour:', currentHour);
    console.log('🤫 Is quiet hours?', isQuietTime);
    console.log('📊 Daily notifications:', dailyCount, '/', maxDaily);
    console.log('✅ Notifications enabled?', notificationService.userPreferences.enableNotifications);
    console.log('📝 Insights notifications enabled?', notificationService.userPreferences.notificationTypes.insights);
    
    // Temporarily override settings for testing
    const originalSettings = {
      enableNotifications: notificationService.userPreferences.enableNotifications,
      quietHours: notificationService.userPreferences.quietHours,
      dailyCount: notificationService.dailyNotificationCount,
      maxDaily: notificationService.userPreferences.maxDailyNotifications,
      insightsEnabled: notificationService.userPreferences.notificationTypes.insights
    };
    
    // Force enable all settings for test
    notificationService.userPreferences.enableNotifications = true;
    notificationService.userPreferences.quietHours = { start: 25, end: 26 }; // Disabled
    notificationService.userPreferences.maxDailyNotifications = 99;
    notificationService.userPreferences.notificationTypes.insights = true;
    notificationService.dailyNotificationCount = 0;
    
    console.log('🔧 Testing with forced settings...');
    
    const testSuccess = await notificationService.sendNotification({
      type: 'insights',
      title: 'TruFare Test Notification',
      message: 'Notification system is working correctly! 🎉',
      priority: 'normal'
    });
    
    // Restore original settings
    notificationService.userPreferences.enableNotifications = originalSettings.enableNotifications;
    notificationService.userPreferences.quietHours = originalSettings.quietHours;
    notificationService.userPreferences.maxDailyNotifications = originalSettings.maxDaily;
    notificationService.userPreferences.notificationTypes.insights = originalSettings.insightsEnabled;
    notificationService.dailyNotificationCount = originalSettings.dailyCount;
    
    if (testSuccess) {
      console.log('✅ Test notification sent successfully');
      sendResponse({
        success: true,
        message: 'Test notification sent successfully'
      });
    } else {
      console.log('❌ Test notification blocked even with forced settings');
      throw new Error('Failed to send test notification - Chrome notifications may be disabled');
    }
    
  } catch (error) {
    console.error('❌ Error in notification test:', error);
    sendResponse({
      success: false,
      error: error.message,
      message: 'Notification test failed'
    });
  }
}

// ===== PHASE VII: PROACTIVE PRICE MONITORING =====

/**
 * Set up background price monitoring
 */
async function initializePriceMonitoring() {
  try {
    console.log('🔄 Initializing price monitoring...');
    
    // Clear any existing alarms
    await chrome.alarms.clearAll();
    
    // Create price monitoring alarm (every 12 hours)
    await chrome.alarms.create('priceMonitoring', {
      delayInMinutes: 1, // Start after 1 minute for testing
      periodInMinutes: 12 * 60 // 12 hours
    });
    
    console.log('✅ Price monitoring alarm created');
  } catch (error) {
    console.error('❌ Error setting up price monitoring:', error);
  }
}

/**
 * Handle alarm events for price monitoring
 */
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'priceMonitoring') {
    console.log('⏰ Price monitoring alarm triggered');
    await performPriceCheck();
  }
});

/**
 * Perform price check for user's tracked events
 */
async function performPriceCheck() {
  try {
    console.log('🔍 Starting price check...');
    
    // Get user authentication status
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
    
    if (!authStatus?.isAuthenticated || !authStatus?.accessToken) {
      console.log('⚠️ User not authenticated, skipping price check');
      return;
    }
    
    // Call backend price monitoring endpoint
    const response = await fetch('https://trufare-ai-chrome-extension-production.up.railway.app/api/monitoring/check-prices', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authStatus.accessToken}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ Price check completed:', data);
      
      // Process any price changes and send notifications
      if (data.priceChanges && data.priceChanges.length > 0) {
        for (const change of data.priceChanges) {
          await sendPriceChangeNotification(change);
        }
      }
    } else {
      console.warn('⚠️ Price check failed:', response.statusText);
    }
    
  } catch (error) {
    console.error('❌ Error during price check:', error);
  }
}

/**
 * Send price change notification
 */
async function sendPriceChangeNotification(priceChange) {
  if (!notificationService) return;
  
  try {
    // Create eventData object in the format expected by notification service
    const eventData = {
      event_title: priceChange.eventName,
      venue: priceChange.venue,
      eventUrl: null // We don't have the URL in price check data
    };
    
    if (priceChange.type === 'decrease') {
      await notificationService.notifyPriceDrop(
        eventData,
        priceChange.oldPrice,
        priceChange.newPrice
      );
    } else if (priceChange.type === 'increase') {
      await notificationService.notifyPriceIncrease(
        eventData,
        priceChange.oldPrice,
        priceChange.newPrice
      );
    }
  } catch (error) {
    console.error('❌ Error sending price change notification:', error);
  }
}

// Initialize price monitoring on startup
chrome.runtime.onStartup.addListener(async () => {
  console.log('🔄 Extension startup');
  await initializeAuthStatus();
  await initializePriceMonitoring();
});

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('🔧 Extension installed/updated:', details.reason);
  await initializeAuthStatus();
  await initializePriceMonitoring();
});

// Initialize auth status immediately when script loads (including reloads)
initializeAuthStatus();

console.log('✅ TruFare Background Script initialized (Phase VII State)'); 