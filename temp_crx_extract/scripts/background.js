import { getSharedMessage, sharedData } from './shared/sharedModule.js';
import { supabase } from './shared/supabaseClient.js'; // Import Supabase client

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
// Note: Ensure your backend is configured to allow CORS from your extension's origin if not already.
const syncBackendSessionWithBackground = async (token) => {
  if (!token) {
    console.log('(Background) No token available, skipping backend sync.');
    return;
  }
  console.log('(Background) Syncing session with backend...');
  try {
    const response = await fetch('http://localhost:3001/api/auth/session', { // Assuming backend runs on port 3001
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
    // This event fires once when the listener is attached, with the current session.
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
      // This case might happen if TOKEN_REFRESHED fails to get a session
      updateAuthStatusInStorage(null);
    }
  } else if (event === 'SIGNED_OUT') {
    updateAuthStatusInStorage(null);
  }
});

// Check initial session on background script startup as well, as onAuthStateChange might take a moment to fire INITIAL_SESSION
// or if the listener is set up after the initial state is already determined by Supabase client.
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
      // Syncing here might be redundant if onAuthStateChange for INITIAL_SESSION handles it,
      // but can be a fallback. Consider if syncBackendSessionWithBackground needed here.
      // await syncBackendSessionWithBackground(session.access_token); 
    } else {
      updateAuthStatusInStorage(null);
    }
  } catch (e) {
    console.error("(Background) Exception during initial auth status check:", e);
    updateAuthStatusInStorage(null);
  }
};

initializeAuthStatus();

// --- Messaging Contract with contentScript.js ---
// Types of messages received BY background.js FROM contentScript.js:
// 1. { type: "ANNOUNCE_PLATFORM", payload: { platform: string } }
//    - Received when content script detects a platform.
// 2. { type: "GET_AUTH_STATUS" }
//    - Received when content script requests auth status.
// 3. { type: "OPEN_CHAT_UI" }
//    - Received when the floating button is clicked.
//
// Types of messages sent FROM background.js TO contentScript.js:
// 1. { type: "AUTH_STATUS_RESPONSE", payload: { isAuthenticated: boolean, user?: object } }
//    - Sent in response to GET_AUTH_STATUS.
// --- End Messaging Contract ---

chrome.runtime.onInstalled.addListener(() => {
  console.log("TruFare AI Extension installed.");
  // On installation, ensure the auth status is initialized correctly.
  initializeAuthStatus(); 
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Message received in background script:", message, "from sender:", sender);

  if (message.type === "ANNOUNCE_PLATFORM") {
    console.log("Platform announced:", message.payload.platform);
    sendResponse({ status: "Platform announcement received", platform: message.payload.platform });
    return true; 
  }
  
  // Example for GET_AUTH_STATUS - now reads from storage
  if (message.type === "GET_AUTH_STATUS") {
    chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('(Background) Error getting auth status for content script:', chrome.runtime.lastError.message);
        sendResponse({ error: 'Failed to get auth status' });
      } else {
        sendResponse({ status: "Auth status response", payload: result[TRUFARE_AUTH_STATUS_KEY] || { isAuthenticated: false, userId: null, email: null } });
      }
    });
    return true; // Important for asynchronous response
  }

  // Handle other message types later (OPEN_CHAT_UI)
}); 