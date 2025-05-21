import { getSharedMessage, sharedData } from './shared/sharedModule.js';

// Placeholder for background script logic
console.log("Background script loaded.");
console.log("Message from shared module (background script):", getSharedMessage());
console.log("Shared data version (background script):", sharedData.version);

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
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("Message received in background script:", message, "from sender:", sender);

  if (message.type === "ANNOUNCE_PLATFORM") {
    console.log("Platform announced:", message.payload.platform);
    // Store this information or act on it later
    sendResponse({ status: "Platform announcement received", platform: message.payload.platform });
    return true; // Indicates that the response will be sent asynchronously or synchronously
  }

  // Handle other message types later (GET_AUTH_STATUS, OPEN_CHAT_UI)

  // Default response if message type is not handled
  // sendResponse({ status: "Message received, but no specific handler for type: " + message.type });
  // return false; // No asynchronous response if not returning true for async
}); 