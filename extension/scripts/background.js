import { getSharedMessage, sharedData } from './shared/sharedModule.js';
import { supabase } from './shared/supabaseClient.js'; // Import Supabase client
import { EventModel } from './models/EventModel.js';

// Placeholder for background script logic
console.log("Background script loaded.");
console.log("Message from shared module (background script):", getSharedMessage());
console.log("Shared data version (background script):", sharedData.version);

const TRUFARE_AUTH_STATUS_KEY = 'trufareAuthStatus';

// Function to update chrome.storage.local with auth status
const updateAuthStatusInStorage = (userObject) => {
  let authStatusToStore;
  if (userObject) {
    authStatusToStore = {
      isAuthenticated: true,
      userId: userObject.id,
      email: userObject.email,
      lastChecked: new Date().toISOString(),
    };
  } else {
    authStatusToStore = {
      isAuthenticated: false,
      userId: null,
      email: null,
      lastChecked: new Date().toISOString(),
    };
  }
  chrome.storage.local.set({ [TRUFARE_AUTH_STATUS_KEY]: authStatusToStore }, () => {
    if (chrome.runtime.lastError) {
      console.error('(Background) Error setting auth status in chrome.storage:', chrome.runtime.lastError.message);
    } else {
      console.log('(Background) Auth status saved to chrome.storage:', authStatusToStore);
    }
  });
};

// Function to call backend /api/auth/session (similar to dashboard's)
const syncBackendSessionWithBackground = async (token) => {
  if (!token) {
    console.log('(Background) No token available, skipping backend sync.');
    return;
  }
  console.log('(Background) Syncing session with backend...');
  try {
    const response = await fetch('http://localhost:3000/api/auth/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    });
    const responseData = await response.json();
    if (!response.ok) {
      console.error('(Background) Backend session sync failed:', responseData.message || response.statusText);
    } else {
      console.log('(Background) Backend session sync successful:', responseData);
    }
  } catch (error) {
    console.error('(Background) Error calling backend /api/auth/session:', error);
  }
};

// Listen for Supabase auth state changes in the background script
supabase.auth.onAuthStateChange(async (event, session) => {
  console.log('(Background) Supabase auth state changed:', event, session);
  if (event === 'INITIAL_SESSION') {
    if (session && session.user) {
      updateAuthStatusInStorage(session.user);
      await syncBackendSessionWithBackground(session.access_token);
    } else {
      updateAuthStatusInStorage(null);
    }
  } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
    if (session && session.user) {
      updateAuthStatusInStorage(session.user);
      await syncBackendSessionWithBackground(session.access_token); 
    } else {
      updateAuthStatusInStorage(null);
    }
  } else if (event === 'SIGNED_OUT') {
    updateAuthStatusInStorage(null);
  }
});

// Check initial session on background script startup
const initializeAuthStatus = async () => {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.error("(Background) Error getting initial session for storage:", error.message);
      updateAuthStatusInStorage(null);
      return;
    }
    console.log("(Background) Initial session for storage:", session);
    if (session && session.user) {
      updateAuthStatusInStorage(session.user);
    } else {
      updateAuthStatusInStorage(null);
    }
  } catch (e) {
    console.error("(Background) Exception during initial auth status check:", e);
    updateAuthStatusInStorage(null);
  }
};

// Test EventModel to ensure bundling works correctly
console.log('[Background] Testing EventModel instantiation...');
try {
  const testEvent = new EventModel({
    eventTitle: 'Test Concert',
    venue: 'Test Arena',
    sourcePlatform: 'test',
    basePrice: 50.00, // $50.00
    totalPrice: 65.50  // $65.50
  });
  
  console.log('[Background] EventModel test successful:', testEvent.toString());
  console.log('[Background] Fee calculation:', {
    feePercentage: testEvent.calculateFeePercentage(),
    feeCategory: testEvent.getFeeCategory(),
    backendFormat: testEvent.toBackendFormat()
  });
} catch (error) {
  console.error('[Background] EventModel test failed:', error);
}

/**
 * Handle extraction result from content script
 * @param {Object} extractionData - Raw extraction data from content script
 * @param {Function} sendResponse - Response function for messaging
 */
async function handleExtractionResult(extractionData, sendResponse) {
  console.log('[Background] Processing extraction result...');
  
  try {
    // Step 1: Create EventModel from extracted data
    let eventModel;
    if (extractionData instanceof EventModel) {
      eventModel = extractionData;
    } else {
      eventModel = EventModel.fromExtractedData(extractionData);
    }
    
    console.log('[Background] Created EventModel:', eventModel.toString());
    
    // Step 2: Validate the event data
    if (!eventModel.isValid()) {
      console.error('[Background] Invalid event data:', {
        sourcePlatform: eventModel.sourcePlatform,
        basePrice: eventModel.basePrice,
        totalPrice: eventModel.totalPrice
      });
      sendResponse({
        success: false,
        error: 'Invalid event data: missing required fields or invalid prices'
      });
      return;
    }
    
    // Step 3: Get authentication token from chrome.storage (where dashboard stored it)
    const authToken = await new Promise((resolve) => {
      chrome.storage.local.get([TRUFARE_AUTH_STATUS_KEY], (result) => {
        if (chrome.runtime.lastError) {
          console.error('[Background] Error getting auth status from storage:', chrome.runtime.lastError.message);
          resolve(null);
        } else {
          const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
          if (authStatus && authStatus.isAuthenticated && authStatus.accessToken) {
            console.log('[Background] Retrieved auth token from storage:', !!authStatus.accessToken);
            resolve(authStatus.accessToken);
          } else {
            console.log('[Background] No valid auth status or token found in storage:', authStatus);
            resolve(null);
          }
        }
      });
    });
    
    if (!authToken) {
      console.error('[Background] No valid authentication token found in storage');
      sendResponse({
        success: false,
        error: 'User not authenticated. Please sign in to save events.'
      });
      return;
    }
    
    // Step 4: Prepare data for backend API
    const backendData = eventModel.toBackendFormat();
    console.log('[Background] Sending to backend:', backendData);
    
    // Step 5: Send to backend API
    const apiResponse = await fetch('http://localhost:3000/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
      body: JSON.stringify(backendData)
    });
    
    const responseData = await apiResponse.json();
    
    if (!apiResponse.ok) {
      console.error('[Background] Backend API error:', {
        status: apiResponse.status,
        statusText: apiResponse.statusText,
        data: responseData
      });
      sendResponse({
        success: false,
        error: `Backend error: ${responseData.message || apiResponse.statusText}`
      });
      return;
    }
    
    // Step 6: Success response
    console.log('[Background] Successfully saved event to backend:', responseData);
    sendResponse({
      success: true,
      message: 'Event saved successfully',
      eventId: responseData.event?.id,
      eventSummary: {
        title: eventModel.eventTitle,
        platform: eventModel.sourcePlatform,
        savings: eventModel.getFeeAmount(),
        feeCategory: eventModel.getFeeCategory()
      }
    });
    
  } catch (error) {
    console.error('[Background] Error processing extraction result:', error);
    sendResponse({
      success: false,
      error: `Processing error: ${error.message}`
    });
  }
}

// --- Messaging Contract ---
// Types of messages received BY background.js FROM contentScript.js:
// 1. { type: "ANNOUNCE_PLATFORM", payload?: { platform: string } }
// 2. { type: "GET_AUTH_STATUS" }
// 3. { type: "EXTRACTION_RESULT", data: EventModel }
// --- End Messaging Contract ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Background received message:", message);

  // Handle platform announcement (legacy format)
  if (message.type === "ANNOUNCE_PLATFORM") {
    const platform = message.payload?.platform || message.platform;
    console.log("Platform announced:", platform);
    sendResponse({ 
      status: "Platform announcement received", 
      platform: platform 
    });
    return true;
  }
  
  // Handle auth status requests
  if (message.type === "GET_AUTH_STATUS") {
    chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('(Background) Error getting auth status for content script:', chrome.runtime.lastError.message);
        sendResponse({ error: 'Failed to get auth status' });
      } else {
        sendResponse({ 
          status: "Auth status response", 
          payload: result[TRUFARE_AUTH_STATUS_KEY] || { 
            isAuthenticated: false, 
            userId: null, 
            email: null 
          } 
        });
      }
    });
    return true; // Important for asynchronous response
  }

  // Handle extraction results (new in Phase IV)
  if (message.type === 'EXTRACTION_RESULT') {
    console.log('[Background] Received extraction result:', message.data);
    
    // Process the extraction result
    handleExtractionResult(message.data, sendResponse);
    return true; // Keep the response channel open for async processing
  }
});

chrome.runtime.onInstalled.addListener(() => {
  console.log("TruFare extension installed/updated.");
  initializeAuthStatus(); 
});

// Initialize auth status on startup
initializeAuthStatus();

console.log("Background script setup complete."); 