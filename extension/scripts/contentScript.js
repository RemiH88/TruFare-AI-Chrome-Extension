import { getSharedMessage, sharedData } from './shared/sharedModule.js';
import { ExtractionEngine } from './ExtractionEngine.js';

// Placeholder for content script logic
console.log("Content script loaded.");
console.log("Message from shared module (content script):", getSharedMessage());
console.log("Shared data version (content script):", sharedData.version);

// Initialize advanced extraction engine
const extractionEngine = new ExtractionEngine();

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
  const hostname = window.location.hostname.toLowerCase();
  const url = window.location.href.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();
  
  // Enhanced debugging for StubHub
  console.log("🔍 Platform Detection Debug:", {
    hostname: hostname,
    pathname: pathname,
    fullUrl: url
  });

  // Check SeatGeek first (most specific)
  if (hostname.includes('seatgeek.com') && 
      (pathname.includes('/events/') || pathname.includes('/checkout') || url.includes('test-seatgeek'))) {
    console.log("Platform detected: SeatGeek");
    return 'SeatGeek';
  }

  if (hostname.includes('seatgeek.com')) {
    console.log("Platform detected: SeatGeek");
    return 'SeatGeek';
  } else if (hostname.includes('ticketmaster.com')) {
    console.log("Platform detected: Ticketmaster");
    return 'Ticketmaster';
  } else if (hostname.includes('stubhub.com')) {
    console.log("✅ Platform detected: StubHub", {
      hostname: hostname,
      pathname: pathname,
      hasCheckout: pathname.includes('/checkout'),
      hasBuy: pathname.includes('/buy'),
      hasSecure: pathname.includes('/secure')
    });
    return 'StubHub';
  } else if (hostname.includes('livenation.com')) {
    console.log("Platform detected: LiveNation");
    return 'LiveNation';
  } else if (hostname.includes('vividseats.com')) {
    console.log("Platform detected: Vivid Seats");
    return 'Vivid Seats';
  }
  
  console.log("❌ No supported platform detected for hostname:", hostname);
  return null;
}

// --- Price Extraction Logic ---
async function attemptPriceExtraction() {
  console.log('[ContentScript] Attempting price extraction with advanced engine...');
  
  const platform = detectPlatform();
  if (!platform) {
    console.log('[ContentScript] Not on a supported platform, skipping extraction');
    return;
  }

  try {
    // Use the advanced extraction engine
    console.log('[ContentScript] Starting extraction with engine...');
    setButtonState('processing'); // Update button to processing state
    
    const extractedData = await extractionEngine.extract();
    
    if (extractedData) {
      console.log('[ContentScript] Extraction successful:', {
        strategy: extractedData.extraction?.strategy,
        confidence: extractedData.extraction?.confidence,
        eventTitle: extractedData.eventTitle,
        basePrice: extractedData.basePrice,
        totalPrice: extractedData.totalPrice
      });
      
      // Send extraction result to background script
      sendExtractionResult(extractedData);
    } else {
      console.log('[ContentScript] Extraction failed - no strategy could extract data');
      setButtonState('error');
      showExtractionError('Unable to extract ticket information from this page');
    }
  } catch (error) {
    console.error('[ContentScript] Extraction engine error:', error);
    setButtonState('error');
    showExtractionError('Extraction error: ' + error.message);
  }
}

// --- Messaging Functions ---
function sendExtractionResult(extractedData) {
  console.log('[ContentScript] Sending extraction result to background...');
  
  try {
    // Convert EventModel to backend format before sending (preserves methods through messaging)
    let backendData;
    
    // Check if toBackendFormat method exists (EventModel instance)
    if (extractedData && typeof extractedData.toBackendFormat === 'function') {
      backendData = extractedData.toBackendFormat();
    } else {
      // Fallback: manually create backend format if methods are lost
      console.log('[ContentScript] Methods lost through messaging, creating backend format manually');
      
      // FIXED: Proper fee calculation for checkout-only scenarios
      const totalPrice = extractedData.totalPrice || 0;
      const basePrice = extractedData.basePrice || 0;
      const feeAmount = totalPrice - basePrice;
      
      // For checkout-only scenarios (basePrice = 0), we can't calculate percentage
      // But we can still track the total amount paid
      let feePercentage = 0;
      let feeCategory = 'Unknown';
      
      if (basePrice > 0) {
        // Normal case: we have both base and total price
        feePercentage = Math.round((feeAmount / basePrice) * 10000) / 100;
        if (feePercentage < 15) feeCategory = 'Low';
        else if (feePercentage <= 25) feeCategory = 'Medium';
        else feeCategory = 'High';
      } else if (totalPrice > 0) {
        // Checkout-only case: estimate fees as reasonable percentage
        // For VividSeats, typical fees are 15-25%, so we'll mark as 'Medium' 
        feeCategory = 'Medium';
        // Don't set a fake percentage - leave as 0 to indicate unknown
        feePercentage = 0;
      }
      
      backendData = {
        event_title: extractedData.eventTitle || '',
        venue: extractedData.venue || '',
        event_date: extractedData.eventDate || '',
        event_url: extractedData.eventUrl || window.location.href,
        source_platform: extractedData.sourcePlatform || '',
        original_price: basePrice, // Will be 0 for checkout-only
        total_price: totalPrice,
        fee_amount: feeAmount, // Total price minus base price (or total price if base = 0)
        fee_percentage: feePercentage, // 0 for checkout-only scenarios
        fee_category: feeCategory, // Estimated category for checkout-only
        section_name: extractedData.sectionName || '',
        row_number: extractedData.rowNumber || '',
        seat_numbers: extractedData.seatNumbers || '',
        ticket_quantity: extractedData.ticketQuantity || 1,
        extracted_at: extractedData.extractedAt || new Date().toISOString()
      };
    }
    
    console.log('[ContentScript] Converted to backend format:', backendData);
    
    chrome.runtime.sendMessage({
      type: 'EXTRACTION_RESULT',
      data: backendData,
      eventModel: extractedData // Keep original for UI feedback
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
          setButtonState('success'); // Update button to success state
        }
        
        // Show AI insights badge if available (regardless of event summary)
        updateAIBadgeFromResponse(response);
        
        // If no event summary but we have success, still show success state
        if (!response.eventSummary) {
          setButtonState('success');
        }
      } else {
        console.error('[ContentScript] Background script error:', response?.error);
        
        // Special handling for tracking limit reached
        if (response?.code === 'TRACKING_LIMIT_REACHED') {
          showTrackingLimitError(response);
        } else {
          showExtractionError(response?.error);
        }
        
        setButtonState('error'); // Update button to error state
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

function showTrackingLimitError(response) {
  console.warn('[ContentScript] Showing tracking limit error to user:', response);
  
  // Create tracking limit specific notification
  const notification = document.createElement('div');
  notification.innerHTML = `
    <div style="
      position: fixed; 
      top: 20px; 
      right: 20px; 
      background: linear-gradient(135deg, #FF6F66, #E53E3E); 
      color: white; 
      padding: 16px 20px; 
      border-radius: 12px; 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
      font-size: 14px; 
      z-index: 10000;
      box-shadow: 0 6px 20px rgba(255, 111, 102, 0.4);
      max-width: 350px;
      border: 2px solid white;
    ">
      <div style="display: flex; align-items: center; margin-bottom: 8px;">
        <span style="font-size: 18px; margin-right: 8px;">🚫</span>
        <strong>Tracking Limit Reached</strong>
      </div>
      <div style="margin-bottom: 8px; font-size: 13px; opacity: 0.9;">
        You're tracking ${response.currentCount}/${response.limit} events
      </div>
      <div style="font-size: 12px; opacity: 0.8;">
        Please untrack some events in your dashboard to track new ones.
      </div>
      <button onclick="window.open('${chrome.runtime.getURL('dashboard/dashboard.html')}', '_blank')" 
              style="
                background: white; 
                color: #E53E3E; 
                border: none; 
                padding: 6px 12px; 
                border-radius: 6px; 
                font-size: 11px; 
                font-weight: 600; 
                cursor: pointer; 
                margin-top: 8px;
              ">
        Open Dashboard
      </button>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  // Remove notification after 8 seconds (longer for important message)
  setTimeout(() => {
    notification.remove();
  }, 8000);
}

function showExtractionError(error) {
  console.warn('[ContentScript] Showing extraction error to user:', error);
  
  let errorMessage = '';
  let errorIcon = '⚠️';
  let backgroundColor = '#ff9800';
  
  // Categorize different types of errors for better user feedback
  if (error && error.includes('not authenticated')) {
    errorMessage = 'Please sign in to save tickets';
    errorIcon = '🔒';
    backgroundColor = '#ff9800';
  } else if (error && error.includes('Unable to extract ticket information')) {
    errorMessage = 'No ticket data found on this page';
    errorIcon = '🔍';
    backgroundColor = '#f44336';
  } else if (error && error.includes('toJSON is not a function')) {
    errorMessage = 'Data processing error - please try again';
    errorIcon = '🔧';
    backgroundColor = '#f44336';
  } else if (error && error.includes('validation failed')) {
    errorMessage = 'Invalid ticket data detected';
    errorIcon = '❌';
    backgroundColor = '#f44336';
  } else if (error && error.includes('Extraction error:')) {
    errorMessage = 'Extraction failed - page may not be supported';
    errorIcon = '🚫';
    backgroundColor = '#f44336';
  } else {
    // Generic error message for unknown errors
    errorMessage = 'Unable to process ticket data';
    errorIcon = '⚠️';
    backgroundColor = '#ff9800';
  }
  
  // Show user-friendly error notification
  const notification = document.createElement('div');
  notification.innerHTML = `
    <div style="
      position: fixed; 
      top: 20px; 
      right: 20px; 
      background: ${backgroundColor}; 
      color: white; 
      padding: 12px 16px; 
      border-radius: 8px; 
      font-family: Arial, sans-serif; 
      font-size: 14px; 
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      max-width: 300px;
    ">
      <strong>${errorIcon} TruFare</strong><br>
      <small>${errorMessage}</small>
    </div>
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 4000);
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

// --- Enhanced Floating Button Logic ---
function createFloatingButton() {
  console.log("Creating enhanced floating button...");

  const button = document.createElement('div');
  button.id = 'trufare-floating-button';
  
  // Create button content with icon, pulse, and AI insights badge
  button.innerHTML = `
    <div class="trufare-button-content">
      <img src="${chrome.runtime.getURL('logos/icon48.png')}" 
           alt="TruFare" 
           style="width: 28px; height: 28px; transition: all 0.3s ease;" />
      <div class="trufare-pulse-ring"></div>
      <div class="trufare-ai-badge" id="trufare-ai-badge" style="display: none;"></div>
    </div>
  `;
  
  // ✅ WCAG 2.1 AA Accessibility enhancements
  button.setAttribute('role', 'button');
  button.setAttribute('aria-label', 'TruFare fee extraction button');
  button.setAttribute('aria-describedby', 'trufare-button-description');
  button.setAttribute('tabindex', '0');
  
  // Enhanced styling with TruFare brand colors and animations
  button.style.cssText = `
    position: fixed;
    bottom: 24px;
    right: 24px;
    width: 56px;
    height: 56px;
    background: linear-gradient(135deg, #FAE355 0%, #F5D93A 100%);
    border-radius: 50%;
    cursor: pointer;
    z-index: 10000;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 16px rgba(250, 227, 85, 0.4), 0 2px 8px rgba(0, 0, 0, 0.1);
    transition: all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
    border: 2px solid rgba(255, 255, 255, 0.8);
    animation: trufareBreathe 3s ease-in-out infinite;
    outline: none;
  `;
  
  // ✅ Add hidden description for screen readers
  if (!document.getElementById('trufare-button-description')) {
    const description = document.createElement('div');
    description.id = 'trufare-button-description';
    description.style.cssText = `
      position: absolute;
      left: -10000px;
      width: 1px;
      height: 1px;
      overflow: hidden;
    `;
    description.textContent = 'Click to extract and analyze ticket fees on this page';
    document.body.appendChild(description);
  }
  
  // Check initial page state and set button accordingly
  updateButtonAvailability();

  // Add CSS animations via style tag
  if (!document.getElementById('trufare-button-styles')) {
    const styleSheet = document.createElement('style');
    styleSheet.id = 'trufare-button-styles';
    styleSheet.textContent = `
      @keyframes trufareBreathe {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      
      @keyframes trufareHover {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-3px); }
      }
      
      @keyframes trufarePulse {
        0% { transform: scale(0.8); opacity: 1; }
        100% { transform: scale(2.5); opacity: 0; }
      }
      
      @keyframes trufareProcessing {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      
      .trufare-pulse-ring {
        position: absolute;
        width: 100%;
        height: 100%;
        border: 2px solid #FAE355;
        border-radius: 50%;
        animation: trufarePulse 2s ease-out infinite;
        opacity: 0.6;
      }
      
      .trufare-button-content {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      }
      
      /* AI Badge */
      .trufare-ai-badge {
        position: absolute;
        top: -8px;
        right: -8px;
        background: linear-gradient(135deg, #9C39FF 0%, #8A2EE6 100%);
        color: white;
        border-radius: 12px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: bold;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        box-shadow: 0 2px 8px rgba(156, 57, 255, 0.4);
        border: 2px solid white;
        white-space: nowrap;
        max-width: 80px;
        overflow: hidden;
        text-overflow: ellipsis;
        z-index: 10002;
        animation: trufareAIBadgePulse 2s ease-in-out infinite;
      }
      
      @keyframes trufareAIBadgePulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
      }
      
      /* ✅ WCAG 2.1 AA Focus indicators for accessibility */
      #trufare-floating-button:focus {
        box-shadow: 0 0 0 3px #9C39FF, 0 0 0 6px rgba(156, 57, 255, 0.3), 0 4px 16px rgba(250, 227, 85, 0.4) !important;
        transform: scale(1.05) !important;
        animation: trufareFocusPulse 2s ease-in-out infinite !important;
      }
      
      #trufare-floating-button:focus-visible {
        box-shadow: 0 0 0 3px #9C39FF, 0 0 0 6px rgba(156, 57, 255, 0.5), 0 4px 16px rgba(250, 227, 85, 0.6) !important;
      }
      
      @keyframes trufareFocusPulse {
        0%, 100% { box-shadow: 0 0 0 3px #9C39FF, 0 0 0 6px rgba(156, 57, 255, 0.3), 0 4px 16px rgba(250, 227, 85, 0.4); }
        50% { box-shadow: 0 0 0 4px #9C39FF, 0 0 0 8px rgba(156, 57, 255, 0.5), 0 6px 20px rgba(250, 227, 85, 0.6); }
      }
    `;
    document.head.appendChild(styleSheet);
  }

  // ✅ Enhanced click handler with smart availability checking
  const handleActivation = (event) => {
    console.log("Enhanced floating button activated!");
    
    // Check if extraction is possible on current page
    if (!isExtractionAvailable()) {
      console.log("Extraction not available on current page, preventing activation");
      event.preventDefault();
      event.stopPropagation();
      
      // Show brief guidance feedback but don't change state if already unavailable
      const currentState = button.style.background;
      if (currentState.includes('#B0B0B0') || currentState.includes('#999999')) {
        // Already in unavailable state, just show a brief tooltip reminder
        showButtonTooltip('Navigate to a ticket page first');
        setTimeout(() => {
          showButtonTooltip('Navigate to a ticket page to track fees');
        }, 2000);
      } else {
        // Not in unavailable state, show guidance
        setButtonState('guidance');
      }
      return;
    }
    
    // Add processing state
    setButtonState('processing');
    
    // Trigger price extraction
    attemptPriceExtraction();
  };

  // Click event handler
  button.addEventListener('click', handleActivation);
  
  // ✅ Keyboard event handler for accessibility
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleActivation(event);
    }
    
    if (event.key === 'Escape') {
      button.blur();
      hideButtonTooltip();
    }
  });

  // Enhanced hover animations
  button.addEventListener('mouseenter', () => {
    button.style.animation = 'trufareHover 1s ease-in-out infinite';
    button.style.transform = 'scale(1.1)';
    button.style.boxShadow = '0 8px 25px rgba(250, 227, 85, 0.6), 0 4px 16px rgba(0, 0, 0, 0.2)';
    
    // Add tooltip
    showButtonTooltip('Click to track ticket fees');
  });

  button.addEventListener('mouseleave', () => {
    button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
    button.style.transform = 'scale(1)';
    button.style.boxShadow = '0 4px 16px rgba(250, 227, 85, 0.4), 0 2px 8px rgba(0, 0, 0, 0.1)';
    
    // Remove tooltip
    hideButtonTooltip();
  });

  document.body.appendChild(button);
  console.log("Enhanced floating button created and added to page.");
}

// Smart availability checking using extraction engine
async function isExtractionAvailable() {
  const platform = detectPlatform();
  if (!platform) return false;
  
  try {
    // Test if any strategy can handle the current page
    const testResults = await extractionEngine.testStrategies();
    
    // Return true if any strategy can handle the current context
    const canExtract = Object.values(testResults).some(result => result.canHandle);
    
    console.log('[ContentScript] Extraction availability check:', {
      platform,
      canExtract,
      availableStrategies: Object.keys(testResults).filter(name => testResults[name].canHandle)
    });
    
    return canExtract;
  } catch (error) {
    console.error('[ContentScript] Error testing extraction availability:', error);
    
    // Fallback to basic URL-based checking
    const url = window.location.href.toLowerCase();
    const pathname = window.location.pathname.toLowerCase();
    
    switch(platform) {
      case 'SeatGeek':
        return pathname.includes('/events/') || 
               pathname.includes('/checkout') || 
               url.includes('test-seatgeek-page.html');
               
      case 'Ticketmaster':
        return pathname.includes('/event/') || 
               pathname.includes('/checkout') || 
               pathname.includes('/purchase');
               
      case 'StubHub':
        const stubhubAvailable = pathname.includes('/event/') || 
               pathname.includes('/checkout') || 
               pathname.includes('/listing/') ||
               pathname.includes('/order/') ||     // StubHub order pages
               pathname.includes('/purchase/') ||  // StubHub purchase flow
               pathname.includes('/confirm/') ||   // StubHub confirmation pages
               pathname.includes('/buy/') ||       // StubHub buy flow (NEW)
               pathname.includes('/secure/') ||    // StubHub secure pages (NEW)
               url.includes('order-summary') ||   // StubHub order summary
               document.title.toLowerCase().includes('order summary') || // Page title check
               document.title.toLowerCase().includes('stubhub') ||       // Generic StubHub page check
               document.querySelector('[class*="order"]') ||             // DOM check for order elements
               document.querySelector('[class*="checkout"]') ||          // DOM check for checkout elements
               document.querySelector('[class*="summary"]');             // DOM check for summary elements
        
        console.log("🎫 StubHub Availability Check:", {
          pathname: pathname,
          available: stubhubAvailable,
          hasCheckout: pathname.includes('/checkout'),
          hasBuy: pathname.includes('/buy/'),
          hasSecure: pathname.includes('/secure/'),
          title: document.title
        });
        
        return stubhubAvailable;
               
      case 'LiveNation':
        return pathname.includes('/event/') || 
               pathname.includes('/checkout') || 
               pathname.includes('/purchase');
               
      case 'Vivid Seats':
        return pathname.includes('/event/') || 
               pathname.includes('/checkout') || 
               pathname.includes('/tickets/');
               
      default:
        return false;
    }
  }
}

async function updateButtonAvailability() {
  const button = document.getElementById('trufare-floating-button');
  if (!button) return;
  
  try {
    const isAvailable = await isExtractionAvailable();
    
    if (isAvailable) {
      setButtonState('available');
    } else {
      setButtonState('unavailable');
    }
  } catch (error) {
    console.error('[ContentScript] Error updating button availability:', error);
    setButtonState('unavailable');
  }
}

// Enhanced button state management with availability states
function setButtonState(state) {
  const button = document.getElementById('trufare-floating-button');
  if (!button) return;

  const content = button.querySelector('.trufare-button-content');
  const img = button.querySelector('img');
  
  switch(state) {
    case 'available':
      button.style.background = 'linear-gradient(135deg, #FAE355 0%, #F5D93A 100%)';
      button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
      button.style.cursor = 'pointer';
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto'; // Re-enable clicking
      if (img) img.style.animation = 'none';
      hideButtonTooltip();
      break;
      
    case 'unavailable':
      button.style.background = 'linear-gradient(135deg, #B0B0B0 0%, #999999 100%)';
      button.style.animation = 'none';
      button.style.cursor = 'not-allowed';
      button.style.opacity = '0.7';
      button.style.pointerEvents = 'none'; // Completely disable clicking
      if (img) img.style.animation = 'none';
      showButtonTooltip('Navigate to a ticket page to track fees');
      break;
      
    case 'guidance':
      button.style.background = 'linear-gradient(135deg, #FF8A00 0%, #E67300 100%)';
      button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
      button.style.cursor = 'pointer';
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto'; // Re-enable clicking
      if (img) img.style.animation = 'none';
      showButtonTooltip('Go to a ticket or checkout page first');
      
      // Reset to availability check after 4 seconds
      setTimeout(() => updateButtonAvailability(), 4000);
      break;
      
    case 'processing':
      button.style.background = 'linear-gradient(135deg, #9C39FF 0%, #8A2EE6 100%)';
      button.style.animation = 'none';
      button.style.cursor = 'wait';
      button.style.opacity = '1';
      button.style.pointerEvents = 'none'; // Disable clicking during processing
      if (img) img.style.animation = 'trufareProcessing 1s linear infinite';
      showButtonTooltip('Processing ticket data...');
      break;
      
    case 'success':
      button.style.background = 'linear-gradient(135deg, #00A699 0%, #059669 100%)';
      button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
      button.style.cursor = 'pointer';
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto'; // Re-enable clicking
      if (img) img.style.animation = 'none';
      showButtonTooltip('Ticket saved successfully!');
      
      // Reset to availability check after 3 seconds
      setTimeout(() => updateButtonAvailability(), 3000);
      break;
      
    case 'ai-insight':
      button.style.background = 'linear-gradient(135deg, #9C39FF 0%, #8A2EE6 100%)';
      button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
      button.style.cursor = 'pointer';
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto';
      if (img) img.style.animation = 'none';
      // Badge and tooltip will be set separately
      break;
      
    case 'error':
      button.style.background = 'linear-gradient(135deg, #FF6F66 0%, #E55A50 100%)';
      button.style.animation = 'trufareBreathe 3s ease-in-out infinite';
      button.style.cursor = 'pointer';
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto'; // Re-enable clicking
      if (img) img.style.animation = 'none';
      
      // Check authentication status to show appropriate error message
      chrome.storage.local.get('trufareAuthStatus', (result) => {
        const authStatus = result.trufareAuthStatus;
        if (authStatus && authStatus.isAuthenticated) {
          showButtonTooltip('Unable to extract ticket data from this page');
        } else {
          showButtonTooltip('Please sign in to save tickets');
        }
      });
      
      // Reset to availability check after 4 seconds
      setTimeout(() => updateButtonAvailability(), 4000);
      break;
      
    case 'default':
    default:
      updateButtonAvailability(); // Delegate to availability check
      break;
  }
}

// Tooltip functionality
function showButtonTooltip(text) {
  hideButtonTooltip(); // Remove existing tooltip
  
  const tooltip = document.createElement('div');
  tooltip.id = 'trufare-button-tooltip';
  tooltip.textContent = text;
  tooltip.style.cssText = `
    position: fixed;
    bottom: 90px;
    right: 24px;
    background: rgba(27, 22, 32, 0.95);
    color: white;
    padding: 8px 12px;
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 12px;
    font-weight: 500;
    z-index: 10001;
    white-space: nowrap;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    opacity: 0;
    transform: translateY(10px);
    transition: all 0.3s ease;
    pointer-events: none;
  `;
  
  document.body.appendChild(tooltip);
  
  // Animate in
  setTimeout(() => {
    tooltip.style.opacity = '1';
    tooltip.style.transform = 'translateY(0)';
  }, 10);
}

function hideButtonTooltip() {
  const tooltip = document.getElementById('trufare-button-tooltip');
  if (tooltip) {
    tooltip.style.opacity = '0';
    tooltip.style.transform = 'translateY(10px)';
    setTimeout(() => tooltip.remove(), 300);
  }
}

// AI Badge Management Functions
function showAIBadge(insight) {
  const badge = document.getElementById('trufare-ai-badge');
  if (!badge) return;
  
  // Set badge text based on insight type
  let badgeText = '';
  let badgeColor = 'linear-gradient(135deg, #9C39FF 0%, #8A2EE6 100%)';
  
  if (insight && insight.badge) {
    badgeText = insight.badge;
    
    // Color-code based on insight type
    if (insight.badge.includes('Good') || insight.badge.includes('Low')) {
      badgeColor = 'linear-gradient(135deg, #00A699 0%, #059669 100%)'; // Green
    } else if (insight.badge.includes('High') || insight.badge.includes('Avoid')) {
      badgeColor = 'linear-gradient(135deg, #FF6F66 0%, #E55A50 100%)'; // Red
    } else if (insight.badge.includes('Medium') || insight.badge.includes('Average')) {
      badgeColor = 'linear-gradient(135deg, #FF8A00 0%, #E67300 100%)'; // Orange
    }
  } else {
    badgeText = 'AI';
  }
  
  badge.textContent = badgeText;
  badge.style.background = badgeColor;
  badge.style.display = 'block';
  
  // Set button to AI insight state
  setButtonState('ai-insight');
  
  // Update tooltip with AI insight message
  if (insight && insight.message) {
    showButtonTooltip(`AI: ${insight.message}`);
  }
  
  console.log('[ContentScript] AI badge displayed:', badgeText);
}

function hideAIBadge() {
  const badge = document.getElementById('trufare-ai-badge');
  if (badge) {
    badge.style.display = 'none';
    badge.textContent = '';
  }
  
  // Reset button state
  updateButtonAvailability();
  
  console.log('[ContentScript] AI badge hidden');
}

function updateAIBadgeFromResponse(response) {
  if (response && response.aiInsights) {
    showAIBadge(response.aiInsights);
    
    // Keep badge visible for 10 seconds, then fade to available state
    setTimeout(() => {
      hideAIBadge();
    }, 10000);
  }
}

// --- Smart Initialization ---
function initialize() {
  console.log('[ContentScript] Initializing...');
  
  // Check if we're on a supported ticketing platform
  const currentPlatform = detectPlatform();
  
  if (currentPlatform) {
    console.log(`[ContentScript] Supported platform detected: ${currentPlatform}`);
    
    // Announce platform for legacy compatibility
    announcePlatform();
    
    // Create floating button only on supported platforms
    createFloatingButton();
    
    // Note: Removed automatic extraction on page load to prevent duplicate entries
    // Extraction now only happens when user clicks the TruFare button
    
    // Set up page change detection for single-page applications
    let currentUrl = window.location.href;
    setInterval(() => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        console.log('[ContentScript] URL changed, updating button availability...');
        
        // Update button availability for new page
        setTimeout(() => {
          updateButtonAvailability();
          // Note: Removed auto-extraction on URL change to prevent duplicates
        }, 1000); // Wait 1 second after URL change
      }
    }, 1000);
  } else {
    console.log('[ContentScript] Not a supported ticketing platform, skipping button creation');
  }
}

// Start initialization when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}

console.log("Content script setup complete."); 