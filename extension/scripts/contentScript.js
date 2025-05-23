import { getSharedMessage, sharedData } from './shared/sharedModule.js';
import { BasicTicketStrategy } from './strategies/BasicTicketStrategy.js';

// Placeholder for content script logic
console.log("Content script loaded.");
console.log("Message from shared module (content script):", getSharedMessage());
console.log("Shared data version (content script):", sharedData.version);

// Initialize extraction strategy
const seatGeekStrategy = new BasicTicketStrategy();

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

// --- Platform Detection Logic ---
function detectPlatform() {
  const hostname = window.location.hostname;
  const pageTitle = document.title;
  const href = window.location.href;
  
  console.log("Detecting platform for hostname:", hostname);

  // Check for test page first
  if (pageTitle.includes('SeatGeek') || 
      document.querySelector('[data-testid="event-title"]') ||
      href.includes('test-seatgeek-page.html') ||
      href.startsWith('file://') && pageTitle.includes('SeatGeek')) {
    console.log("Platform detected: SeatGeek (Test Page)");
    return 'SeatGeek';
  }

  if (hostname.includes('seatgeek.com')) {
    console.log("Platform detected: SeatGeek");
    return 'SeatGeek';
  } else if (hostname.includes('ticketmaster.com')) {
    console.log("Platform detected: Ticketmaster");
    return 'Ticketmaster';
  } else if (hostname.includes('stubhub.com')) {
    console.log("Platform detected: StubHub");
    return 'StubHub';
  } else if (hostname.includes('livenation.com')) {
    console.log("Platform detected: LiveNation");
    return 'LiveNation';
  } else if (hostname.includes('vividseats.com')) {
    console.log("Platform detected: Vivid Seats");
    return 'Vivid Seats';
  }
  
  console.log("No supported platform detected");
  return null;
}

// --- Price Extraction Logic ---
function attemptPriceExtraction() {
  console.log('[ContentScript] Attempting price extraction...');
  
  const platform = detectPlatform();
  if (!platform) {
    console.log('[ContentScript] Not on a supported platform, skipping extraction');
    return;
  }

  // Currently only SeatGeek is implemented
  if (platform === 'SeatGeek') {
    if (seatGeekStrategy.canExtract()) {
      console.log('[ContentScript] SeatGeek page supports extraction, starting...');
      
      const extractedData = seatGeekStrategy.extract();
      if (extractedData) {
        console.log('[ContentScript] Extraction successful:', seatGeekStrategy.getSummary(extractedData));
        
        // Send extraction result to background script
        sendExtractionResult(extractedData);
      } else {
        console.log('[ContentScript] Extraction failed or no valid data found');
      }
    } else {
      console.log('[ContentScript] SeatGeek page does not support extraction (likely search/home page)');
    }
  } else {
    console.log(`[ContentScript] ${platform} extraction not yet implemented`);
  }
}

// --- Messaging Functions ---
function sendExtractionResult(extractedData) {
  console.log('[ContentScript] Sending extraction result to background...');
  
  try {
    chrome.runtime.sendMessage({
      type: 'EXTRACTION_RESULT',
      data: extractedData
    }, (response) => {
      if (chrome.runtime.lastError) {
        // Handle extension context invalidated error gracefully
        if (chrome.runtime.lastError.message?.includes('Extension context invalidated')) {
          console.warn('[ContentScript] Extension context invalidated - this is normal when extension is reloaded');
          return;
        }
        console.error('[ContentScript] Error sending extraction result:', chrome.runtime.lastError.message);
        return;
      }
      
      if (response?.success) {
        console.log('[ContentScript] Extraction result processed successfully:', response.message);
        
        // Show user feedback if we have event summary
        if (response.eventSummary) {
          showExtractionFeedback(response.eventSummary);
        }
      } else {
        console.error('[ContentScript] Background script error:', response?.error);
        showExtractionError(response?.error);
      }
    });
  } catch (error) {
    // Catch any synchronous errors during message sending
    if (error.message?.includes('Extension context invalidated')) {
      console.warn('[ContentScript] Extension context invalidated during message send - this is normal when extension is reloaded');
    } else {
      console.error('[ContentScript] Unexpected error sending message:', error);
    }
  }
}

function showExtractionFeedback(eventSummary) {
  // Create a subtle notification to inform user
  const notification = document.createElement('div');
  notification.innerHTML = `
    <div style="
      position: fixed; 
      top: 20px; 
      right: 20px; 
      background: #4CAF50; 
      color: white; 
      padding: 12px 16px; 
      border-radius: 8px; 
      font-family: Arial, sans-serif; 
      font-size: 14px; 
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      max-width: 300px;
    ">
      <strong>✅ TruFare: Ticket Saved!</strong><br>
      <small>${eventSummary.title}</small><br>
      <small>Fee Level: <strong>${eventSummary.feeCategory}</strong> 
      (+$${eventSummary.savings.toFixed(2)})</small>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  // Remove notification after 5 seconds
  setTimeout(() => {
    notification.remove();
  }, 5000);
}

function showExtractionError(error) {
  console.warn('[ContentScript] Showing extraction error to user:', error);
  
  // Only show error if it's related to authentication (user can act on it)
  if (error && error.includes('not authenticated')) {
    const notification = document.createElement('div');
    notification.innerHTML = `
      <div style="
        position: fixed; 
        top: 20px; 
        right: 20px; 
        background: #ff9800; 
        color: white; 
        padding: 12px 16px; 
        border-radius: 8px; 
        font-family: Arial, sans-serif; 
        font-size: 14px; 
        z-index: 10000;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        max-width: 300px;
      ">
        <strong>🔒 TruFare</strong><br>
        <small>Please sign in to save tickets</small>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 4000);
  }
}

// --- Platform Announcement (Legacy) ---
function announcePlatform() {
  const platform = detectPlatform();
  if (platform) {
    try {
      chrome.runtime.sendMessage({
        type: "ANNOUNCE_PLATFORM",
        payload: { platform: platform }
      }, (response) => {
        if (chrome.runtime.lastError) {
          // Handle extension context invalidated error gracefully
          if (chrome.runtime.lastError.message?.includes('Extension context invalidated')) {
            console.warn('[ContentScript] Extension context invalidated during platform announcement - this is normal when extension is reloaded');
            return;
          }
          console.error("Error announcing platform:", chrome.runtime.lastError.message);
        } else {
          console.log("Platform announcement response:", response);
        }
      });
    } catch (error) {
      // Catch any synchronous errors during message sending
      if (error.message?.includes('Extension context invalidated')) {
        console.warn('[ContentScript] Extension context invalidated during platform announcement - this is normal when extension is reloaded');
      } else {
        console.error('[ContentScript] Unexpected error announcing platform:', error);
      }
    }
  }
}

// --- Floating Button Logic ---
function createFloatingButton() {
  console.log("Creating floating button...");

  const button = document.createElement('div');
  button.id = 'trufare-floating-button';
  button.innerHTML = `
    <img src="${chrome.runtime.getURL('logos/icon48.png')}" 
         alt="TruFare" 
         style="width: 24px; height: 24px;" />
  `;
  button.style.cssText = `
    position: fixed;
    top: 20px;
    left: 20px;
    width: 48px;
    height: 48px;
    background-color: #007bff;
    border-radius: 50%;
    cursor: pointer;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
    transition: all 0.3s ease;
  `;

  button.addEventListener('click', () => {
    console.log("Floating button clicked!");
    // For now, trigger price extraction manually
    attemptPriceExtraction();
  });

  button.addEventListener('mouseenter', () => {
    button.style.transform = 'scale(1.1)';
    button.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.3)';
  });

  button.addEventListener('mouseleave', () => {
    button.style.transform = 'scale(1)';
    button.style.boxShadow = '0 4px 8px rgba(0, 0, 0, 0.2)';
  });

  document.body.appendChild(button);
  console.log("Floating button created and added to page.");
}

// --- Initialization ---
function initialize() {
  console.log('[ContentScript] Initializing...');
  
  // Announce platform for legacy compatibility
  announcePlatform();
  
  // Create floating button
  createFloatingButton();
  
  // Auto-attempt extraction on page load (for supported pages)
  setTimeout(() => {
    attemptPriceExtraction();
  }, 2000); // Wait 2 seconds for page to load
  
  // Set up page change detection for single-page applications
  let currentUrl = window.location.href;
  setInterval(() => {
    if (window.location.href !== currentUrl) {
      currentUrl = window.location.href;
      console.log('[ContentScript] URL changed, re-attempting extraction...');
      setTimeout(attemptPriceExtraction, 1000); // Wait 1 second after URL change
    }
  }, 1000);
}

// Start initialization when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}

console.log("Content script setup complete."); 