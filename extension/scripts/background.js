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

// Constants
const TRUFARE_AUTH_STATUS_KEY = 'trufareAuthStatus';

console.log('🚀 TruFare Background Script loaded');
console.log('📦 Shared module test:', getSharedMessage());

/**
 * Extension Installation/Update Handler
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('🔧 Extension installed/updated:', details.reason);
  
  // Initialize auth status on install
  await initializeAuthStatus();
});

/**
 * Extension Startup Handler
 */
chrome.runtime.onStartup.addListener(async () => {
  console.log('🔄 Extension startup');
  await initializeAuthStatus();
});

/**
 * Initialize authentication status
 */
async function initializeAuthStatus() {
  try {
    console.log('🔐 Initializing auth status...');
    
    // Get current Supabase session
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) {
      console.error('❌ Error getting Supabase session:', error);
    }

    const authStatus = {
      isAuthenticated: !!session,
      userId: session?.user?.id || null,
      email: session?.user?.email || null,
      lastChecked: new Date().toISOString()
    };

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

    // Step 1: Validate EventModel data
    if (!message.data || !message.data.isValid) {
      throw new Error('Invalid EventModel data received');
    }

    // Step 2: Get user authentication status
    const result = await chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY]);
    const authStatus = result[TRUFARE_AUTH_STATUS_KEY];

    if (!authStatus?.isAuthenticated) {
      throw new Error('User not authenticated');
    }

    // Step 3: Get Supabase session for API call
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      throw new Error('No active Supabase session');
    }

    // Step 4: Convert EventModel to backend format
    const backendData = message.data.toBackendFormat();
    console.log('📤 Sending event data to backend:', backendData);

    // Step 5: Send to backend API
    const response = await fetch('http://localhost:3000/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session.access_token}`
      },
      body: JSON.stringify(backendData)
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Backend API error: ${errorData.message || response.statusText}`);
    }

    const responseData = await response.json();
    console.log('✅ Event saved successfully:', responseData);

    // Step 6: Send success response
    sendResponse({
      success: true,
      data: responseData,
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

console.log('✅ TruFare Background Script initialized (Phase VI State)'); 