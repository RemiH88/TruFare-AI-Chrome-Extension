import { getSharedMessage, sharedData } from './shared/sharedModule.js';

// Placeholder for content script logic
console.log("Content script loaded.");
console.log("Message from shared module (content script):", getSharedMessage());
console.log("Shared data version (content script):", sharedData.version);

// --- Messaging Contract with background.js ---
// Types of messages sent FROM contentScript TO background.js:
// 1. { type: "ANNOUNCE_PLATFORM", payload: { platform: string } }
//    - Sent when a platform (e.g., SeatGeek) is detected.
// 2. { type: "GET_AUTH_STATUS" }
//    - Sent to request the current authentication status.
// 3. { type: "OPEN_CHAT_UI" }
//    - Sent when the floating button is clicked to signal opening the chat.
//
// Types of messages received BY contentScript FROM background.js:
// 1. { type: "AUTH_STATUS_RESPONSE", payload: { isAuthenticated: boolean, user?: object } }
//    - Response to GET_AUTH_STATUS.
// --- End Messaging Contract ---

function injectFloatingButton() {
  const button = document.createElement('div');
  button.id = 'trufare-floating-button';
  button.style.position = 'fixed';
  button.style.bottom = '20px';
  button.style.right = '20px';
  button.style.width = '50px';
  button.style.height = '50px';
  button.style.backgroundColor = 'yellow'; // Placeholder, will use logo
  button.style.borderRadius = '50%';
  button.style.zIndex = '9999';
  button.style.cursor = 'pointer';
  button.innerHTML = '<img src="' + chrome.runtime.getURL("logos/icon48.png") + '" alt="TruFare" style="width:100%; height:100%;">' // Using icon48 for now
  button.onclick = () => {
    console.log("Floating button clicked!");
    // Later, this will open the chat interface
  };
  document.body.appendChild(button);
  console.log("Floating button injected.");
}

function detectPlatform() {
  const hostname = window.location.hostname;
  let platform = "Unknown";
  if (hostname.includes("seatgeek.com")) {
    platform = "SeatGeek";
  } else if (hostname.includes("ticketmaster.com")) {
    platform = "Ticketmaster";
  }
  // Add more platforms later
  console.log("Detected platform:", platform);
  // Send platform info to background script
  chrome.runtime.sendMessage({ type: "ANNOUNCE_PLATFORM", payload: { platform } }, (response) => {
    if (chrome.runtime.lastError) {
      console.warn("Error sending ANNOUNCE_PLATFORM:", chrome.runtime.lastError.message);
    } else {
      console.log("Background script responded to ANNOUNCE_PLATFORM:", response);
    }
  });
  return platform;
}

// Run on page load
injectFloatingButton();
detectPlatform(); 