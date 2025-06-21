import { supabase } from '../scripts/shared/supabaseClient.js';
import { ChromeOAuthHandler } from '../scripts/shared/chromeOAuth.js';

console.log("Dashboard script loaded.");

// Initialize Chrome OAuth handler
const chromeOAuth = new ChromeOAuthHandler(supabase);

const TRUFARE_AUTH_STATUS_KEY = 'trufareAuthStatus';

// Dashboard state management
let dashboardState = {
  isLoading: false,
  data: null,
  error: null,
  lastUpdated: null
};

// Global dashboard refresh function accessible from anywhere
window.refreshDashboard = function() {
  console.log('[Dashboard] Triggering dashboard refresh...');
  chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
    const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
    if (authStatus && authStatus.accessToken) {
      // Trigger a custom event for dashboard refresh
      window.dispatchEvent(new CustomEvent('refreshDashboard', { detail: authStatus.accessToken }));
    } else {
      console.error('[Dashboard] No access token available for refresh');
    }
  });
};

// ===== PHASE VIII: ASK TRU CONVERSATIONAL INTERFACE =====

/**
 * Ask Tru conversation state
 */
let conversationState = {
  isVisible: false,
  conversationHistory: [],
  isLoading: false
};

/**
 * Initialize Ask Tru interface
 */
function initializeAskTru() {
  const askTruSection = document.getElementById('ask-tru-section');
  const questionInput = document.getElementById('tru-question-input');
  const sendButton = document.getElementById('send-question-btn');
  const inputStatus = document.getElementById('input-status');

  if (!askTruSection || !questionInput || !sendButton) {
    console.warn('Ask Tru elements not found in DOM');
    return;
  }

  // Add event listeners
  sendButton.addEventListener('click', handleSendQuestion);
  questionInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendQuestion();
    }
  });

  // Add suggestion chip listeners
  const suggestionChips = document.querySelectorAll('.suggestion-chip');
  suggestionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const question = chip.getAttribute('data-question');
      if (question) {
        questionInput.value = question;
        handleSendQuestion();
      }
    });
  });

  console.log('✅ Ask Tru interface initialized');
}

/**
 * Show/hide Ask Tru interface based on authentication status
 */
function toggleAskTruVisibility(isAuthenticated) {
  const askTruSection = document.getElementById('ask-tru-section');
  if (askTruSection) {
    if (isAuthenticated) {
      askTruSection.style.display = 'flex';
      conversationState.isVisible = true;
      
      // Initialize if not already done
      if (!askTruSection.dataset.initialized) {
        initializeAskTru();
        askTruSection.dataset.initialized = 'true';
      }
    } else {
      askTruSection.style.display = 'none';
      conversationState.isVisible = false;
    }
  }
}

/**
 * Handle sending a question to Tru
 */
async function handleSendQuestion() {
  const questionInput = document.getElementById('tru-question-input');
  const sendButton = document.getElementById('send-question-btn');
  const inputStatus = document.getElementById('input-status');
  
  if (!questionInput || !sendButton || !inputStatus) return;
  
  const question = questionInput.value.trim();
  if (!question || conversationState.isLoading) return;

  try {
    // Update UI state
    conversationState.isLoading = true;
    sendButton.disabled = true;
    questionInput.disabled = true;
    inputStatus.textContent = 'Asking Tru...';
    inputStatus.className = 'input-status loading';

    // Add user message to conversation
    addMessageToConversation(question, 'user');
    
    // Clear input
    questionInput.value = '';

    // Show typing indicator
    showTypingIndicator();

    // Get auth token
    const authStatus = await getAuthStatus();
    if (!authStatus || !authStatus.accessToken) {
      throw new Error('Please sign in to ask Tru questions');
    }

    // Send question to backend
    const response = await fetch('http://localhost:3000/api/ai/conversation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authStatus.accessToken}`
      },
      body: JSON.stringify({
        question: question,
        conversationHistory: conversationState.conversationHistory.slice(-10) // Last 10 exchanges
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    const data = await response.json();
    
    if (data.success && data.data) {
      // Remove typing indicator
      hideTypingIndicator();
      
      // Add Tru's response to conversation
      addMessageToConversation(data.data.response, 'tru');
      
      // Update conversation history
      conversationState.conversationHistory.push({
        question: question,
        response: data.data.response,
        timestamp: data.data.timestamp
      });

      // Update status
      inputStatus.textContent = `Tru analyzed ${data.data.context.eventsAnalyzed} events`;
      inputStatus.className = 'input-status success';
      
    } else {
      throw new Error('Invalid response from Tru');
    }

  } catch (error) {
    console.error('❌ Error asking Tru:', error);
    
    // Remove typing indicator
    hideTypingIndicator();
    
    // Add error message
    addMessageToConversation(
      `Sorry, I'm having trouble right now. ${error.message.includes('sign in') ? 'Please make sure you\'re signed in.' : 'Please try again in a moment.'}`,
      'tru',
      true
    );
    
    // Update status
    inputStatus.textContent = `Error: ${error.message}`;
    inputStatus.className = 'input-status error';
    
  } finally {
    // Reset UI state
    conversationState.isLoading = false;
    sendButton.disabled = false;
    questionInput.disabled = false;
    
    // Clear status after delay
    setTimeout(() => {
      if (inputStatus) {
        inputStatus.textContent = '';
        inputStatus.className = 'input-status';
      }
    }, 3000);
  }
}

/**
 * Add a message to the conversation display
 */
function addMessageToConversation(message, sender, isError = false) {
  const conversationContainer = document.getElementById('conversation-container');
  if (!conversationContainer) return;

  const messageDiv = document.createElement('div');
  messageDiv.className = sender === 'user' ? 'user-message' : 'tru-message';
  
      const avatar = sender === 'user' ? '👤' : '<img src="../logos/icon48.png" alt="Tru" style="width: 24px; height: 24px; border-radius: 50%;">';
  const avatarClass = sender === 'user' ? 'user-avatar' : 'tru-avatar';
  
  messageDiv.innerHTML = `
    <div class="message-avatar ${avatarClass}">${avatar}</div>
    <div class="message-content ${isError ? 'error-message' : ''}">
      <p>${message}</p>
    </div>
  `;

  conversationContainer.appendChild(messageDiv);
  
  // Scroll to bottom
  conversationContainer.scrollTop = conversationContainer.scrollHeight;
}

/**
 * Show typing indicator
 */
function showTypingIndicator() {
  const conversationContainer = document.getElementById('conversation-container');
  if (!conversationContainer) return;

  const typingDiv = document.createElement('div');
  typingDiv.className = 'tru-message typing-indicator-message';
  typingDiv.id = 'typing-indicator';
  
  typingDiv.innerHTML = `
    <div class="message-avatar"><img src="../logos/icon48.png" alt="Tru" style="width: 24px; height: 24px; border-radius: 50%;"></div>
    <div class="typing-indicator">
      <span>Tru is thinking</span>
      <div class="typing-dots">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;

  conversationContainer.appendChild(typingDiv);
  conversationContainer.scrollTop = conversationContainer.scrollHeight;
}

/**
 * Hide typing indicator
 */
function hideTypingIndicator() {
  const typingIndicator = document.getElementById('typing-indicator');
  if (typingIndicator) {
    typingIndicator.remove();
  }
}

/**
 * Get current auth status
 */
function getAuthStatus() {
  return new Promise((resolve) => {
    chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error('Error getting auth status:', chrome.runtime.lastError);
        resolve(null);
      } else {
        resolve(result[TRUFARE_AUTH_STATUS_KEY]);
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const statusText = document.getElementById('status-text');
  const signInButton = document.getElementById('sign-in-button');
  const signOutButton = document.getElementById('sign-out-button');
  const userEmailDisplay = document.getElementById('user-email') || document.createElement('p');
  if (!userEmailDisplay.id) { // If it was just created
    userEmailDisplay.id = 'user-email';
    const authStatusDiv = document.getElementById('auth-status');
    if (authStatusDiv && signOutButton) {
      authStatusDiv.insertBefore(userEmailDisplay, signOutButton);
    }
  }

  // Dashboard UI elements (will be created dynamically)
  let dashboardContainer = document.getElementById('dashboard-container');
  if (!dashboardContainer) {
    dashboardContainer = document.createElement('div');
    dashboardContainer.id = 'dashboard-container';
    document.body.appendChild(dashboardContainer);
  }

  const updateUI = (authStatus) => {
    if (authStatus && authStatus.isAuthenticated && authStatus.email) {
      statusText.textContent = "Authenticated";
      statusText.className = "authenticated"; // Add class for CSS styling
      userEmailDisplay.textContent = `Signed in as: ${authStatus.email}`;
      signInButton.style.display = 'none';
      signOutButton.style.display = 'block';
      
      // Load dashboard data when authenticated
      loadDashboardData(authStatus.accessToken);
    } else {
      statusText.textContent = "Not Authenticated";
      statusText.className = ""; // Remove authenticated class
      userEmailDisplay.textContent = '';
      signInButton.style.display = 'block';
      signOutButton.style.display = 'none';
      
      // Clear dashboard when not authenticated
      clearDashboard();
    }
    
    // Show/hide Ask Tru based on authentication
    toggleAskTruVisibility(authStatus && authStatus.isAuthenticated);
  };

  // Function to update chrome.storage.local and the UI
  const setAuthStatus = (userObject, sessionData = null) => {
    let authStatusToStore;
    if (userObject && sessionData) {
      authStatusToStore = {
        isAuthenticated: true,
        userId: userObject.id,
        email: userObject.email,
        accessToken: sessionData.access_token, // Store the Supabase JWT for backend calls
        expiresAt: sessionData.expires_at,
        lastChecked: new Date().toISOString(),
      };
    } else {
      authStatusToStore = {
        isAuthenticated: false,
        userId: null,
        email: null,
        accessToken: null,
        expiresAt: null,
        lastChecked: new Date().toISOString(),
      };
    }
    chrome.storage.local.set({ [TRUFARE_AUTH_STATUS_KEY]: authStatusToStore }, () => {
      if (chrome.runtime.lastError) {
        console.error('Error setting auth status in chrome.storage:', chrome.runtime.lastError.message);
      } else {
        console.log('Auth status saved to chrome.storage:', authStatusToStore);
        updateUI(authStatusToStore); // Update UI after successful storage
      }
    });
  };

  const handleSignIn = async () => {
    console.log("[Dashboard] Attempting Google Sign-In via Chrome OAuth Handler...");
    
    // Temporarily disable development bypass to test real authentication
    // if (window.location.hostname === 'localhost' || window.location.protocol === 'chrome-extension:') {
    //   console.log("[Dashboard] Development mode: using mock authentication");
    //   const mockResult = {
    //     user: { id: 'dev-user-123', email: 'dev@test.com' },
    //     session: { access_token: 'mock-jwt-token-for-dev', expires_at: Date.now() + 3600000 }
    //   };
    //   
    //   setAuthStatus(mockResult.user, mockResult.session);
    //   await syncBackendSession(mockResult.session.access_token);
    //   return;
    // }
    
    try {
      // Use our Chrome-specific OAuth handler
      const result = await chromeOAuth.signInWithGoogle();

      if (result.error) {
        console.error("[Dashboard] Chrome OAuth Sign-In failed:", result.error);
        alert(`Sign-in failed: ${result.error}`);
        setAuthStatus(null);
      } else if (result.user && result.session) {
        console.log("[Dashboard] Chrome OAuth Sign-In successful:", result.user);
        
        // ChromeOAuth handler already got the Supabase JWT from backend
        // result.session.access_token is already a Supabase JWT, not a Google token
        console.log("[Dashboard] Using Supabase JWT from ChromeOAuth handler");
        setAuthStatus(result.user, result.session);
      } else {
        console.warn("[Dashboard] Chrome OAuth completed but no user/session data received.");
        setAuthStatus(null);
      }
    } catch (err) {
      console.error("[Dashboard] Exception during Chrome OAuth Sign-In:", err);
      alert(`Sign-in exception: ${err.message || err}`);
      setAuthStatus(null);
    }
  };

  const handleSignOut = async () => {
    console.log("Attempting Sign-Out...");
    const result = await chromeOAuth.signOut();
    if (result.error) {
      console.error("Error during signOut:", result.error);
      alert(`Sign-out failed: ${result.error}`);
    } else {
      console.log("Sign-out successful.");
      // Clear the stored auth status
      setAuthStatus(null);
    }
  };

  if (signInButton) signInButton.onclick = handleSignIn;
  if (signOutButton) signOutButton.onclick = handleSignOut;

  // CRITICAL: Check for existing authentication on startup
  (async () => {
    console.log('[Dashboard] Checking for existing authentication on startup...');
    try {
      const existingAuthStatus = await getAuthStatus();
      if (existingAuthStatus && existingAuthStatus.isAuthenticated) {
        console.log('[Dashboard] Found existing authentication:', existingAuthStatus);
        updateUI(existingAuthStatus);
      } else {
        console.log('[Dashboard] No existing authentication found');
        updateUI(null);
      }
    } catch (error) {
      console.error('[Dashboard] Error checking existing authentication:', error);
      updateUI(null);
    }
  })();

  // Listen for auth status changes (e.g., from background script)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes[TRUFARE_AUTH_STATUS_KEY]) {
      console.log('[Dashboard] Auth status changed in storage:', changes[TRUFARE_AUTH_STATUS_KEY].newValue);
      updateUI(changes[TRUFARE_AUTH_STATUS_KEY].newValue);
    }
  });

  const syncBackendSession = async (googleAccessToken, userInfo) => {
    if (!googleAccessToken || !userInfo) {
      console.log('No Google access token or user info available, skipping backend sync.');
      return null;
    }
    console.log('[Dashboard] Syncing session with backend using Google access token...');
    try {
      const response = await fetch('http://localhost:3000/api/auth/chrome-extension', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          access_token: googleAccessToken,
          user_info: userInfo
        })
      });
      const responseData = await response.json();
      if (!response.ok) {
        console.error('[Dashboard] Backend session sync failed:', responseData.message || response.statusText);
        return null;
      } else {
        console.log('[Dashboard] Backend session sync successful:', responseData);
        // Return the Supabase JWT from backend (it's in session.access_token)
        return responseData.session?.access_token;
      }
    } catch (error) {
      console.error('[Dashboard] Error calling backend /api/auth/chrome-extension:', error);
      return null;
    }
  };

  // Dashboard data fetching functions
  const loadDashboardData = async (accessToken) => {
    if (!accessToken) {
      console.error('[Dashboard] No access token provided for data loading');
      return;
    }

    console.log('[Dashboard] Loading dashboard data...');
    dashboardState.isLoading = true;
    updateDashboardUI();

    try {
      const response = await fetch('http://localhost:3000/api/dashboard/summary', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      if (responseData.success && responseData.data) {
        dashboardState.data = responseData.data;
        dashboardState.error = null;
        dashboardState.lastUpdated = new Date().toISOString();
        console.log('[Dashboard] Data loaded successfully:', dashboardState.data.summary);
      } else {
        throw new Error('Invalid response format from dashboard API');
      }

    } catch (error) {
      console.error('[Dashboard] Error loading dashboard data:', error);
      dashboardState.error = error.message;
      dashboardState.data = null;
    } finally {
      dashboardState.isLoading = false;
      updateDashboardUI();
    }
  };

  const clearDashboard = () => {
    dashboardState = {
      isLoading: false,
      data: null,
      error: null,
      lastUpdated: null
    };
    updateDashboardUI();
  };

  const updateDashboardUI = () => {
    const container = document.getElementById('dashboard-container');
    if (!container) return;

    if (dashboardState.isLoading) {
      container.innerHTML = `
        <div class="loading-state">
          <div class="loading-spinner"></div>
          <p>Loading your dashboard...</p>
        </div>
      `;
      return;
    }

    if (dashboardState.error) {
      container.innerHTML = `
        <div class="error-state">
          <h3>⚠️ Error Loading Dashboard</h3>
          <p>${dashboardState.error}</p>
          <button id="retry-button" class="retry-btn">Try Again</button>
        </div>
      `;
      
      // Add retry functionality
      const retryButton = document.getElementById('retry-button');
      if (retryButton) {
        retryButton.onclick = () => {
          chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
            const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
            if (authStatus && authStatus.accessToken) {
              loadDashboardData(authStatus.accessToken);
            }
          });
        };
      }
      return;
    }

    if (!dashboardState.data) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Welcome to TruFare! 🎫</h3>
          <p>Start tracking ticket fees by visiting a supported ticketing site and clicking the TruFare button.</p>
        </div>
      `;
      return;
    }

    // Render full dashboard with data
    renderDashboard(dashboardState.data);
  };

  const renderDashboard = (data) => {
    const container = document.getElementById('dashboard-container');
    if (!container) return;

    const { summary, events, statistics } = data;

    container.innerHTML = `
      <div class="dashboard-content">
        <!-- Summary Stats -->
        <div class="summary-section">
          <h2>💰 Fees Uncovered</h2>
          <div class="stats-grid">
            <div class="stat-card primary">
              <div class="stat-value">${summary.totalFeesRevealedFormatted}</div>
              <div class="stat-label">Hidden Fees Revealed</div>
            </div>
            <div class="stat-card ${summary.totalEvents >= 30 ? 'warning' : ''}">
              <div class="stat-value">${summary.totalEvents}</div>
              <div class="stat-label">Events Tracked ${summary.totalEvents >= 30 ? '(Limit Reached!)' : `(${30 - summary.totalEvents} remaining)`}</div>
            </div>
            <div class="stat-card">
              <div class="stat-value">${summary.averageFeePercentageFormatted}</div>
              <div class="stat-label">Average Fee %</div>
            </div>
          </div>
          ${summary.totalEvents >= 30 ? `
            <div class="limit-warning">
              ⚠️ You've reached the 30-event tracking limit. Please untrack some events to track new ones.
            </div>
          ` : ''}
        </div>

        <!-- All Tracked Events -->
        <div class="events-section">
          <div class="events-header">
            <h3>🎫 Your Tracked Events</h3>
            <span class="events-counter">${events.length} ${events.length === 1 ? 'event' : 'events'}</span>
          </div>
          <div class="events-list-container">
            <div class="events-list" id="events-list">
              ${events.length > 0 ? events.map(event => `
              <div class="event-card" data-event-id="${event.id}">
                <div class="event-header">
                  <h4 class="event-title">${event.eventName || 'Event'}</h4>
                  <span class="fee-badge fee-${event.feeCategory.toLowerCase()}">${event.feeCategory}</span>
                </div>
                <div class="event-details">
                  <p class="venue">${event.venue || ''}</p>
                  <p class="platform">${event.sourcePlatform}</p>
                </div>
                <div class="event-pricing">
                  <span class="original-price">${event.originalPriceFormatted}</span>
                  <span class="arrow">→</span>
                  <span class="total-price">${event.totalPriceFormatted}</span>
                  <span class="fee-amount">(+${event.feeAmountFormatted} fees)</span>
                </div>
                <button class="untrack-action-btn" data-event-id="${event.id}" data-event-name="${event.eventName || 'Event'}" title="Remove this event from tracking">
                  Untrack event
                </button>
              </div>
            `).join('') : '<p class="no-events">No events tracked yet. Visit a ticketing site to get started!</p>'}
            </div>
          </div>
        </div>

        <!-- Platform Breakdown -->
        ${Object.keys(statistics.platformBreakdown).length > 0 ? `
          <div class="platforms-section">
            <h3>🏢 Platform Breakdown</h3>
            <div class="platform-stats">
              ${Object.entries(statistics.platformBreakdown).map(([platform, stats]) => `
                <div class="platform-card">
                  <div class="platform-name">${platform}</div>
                  <div class="platform-details">
                    <span>${stats.count} events</span>
                    <span>${stats.totalFeesRevealedFormatted} fees</span>
                    <span>${stats.averageFeePercentageFormatted} avg</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Refresh Button -->
        <div class="actions-section">
          <button id="refresh-dashboard" class="refresh-btn">🔄 Refresh Data</button>
          <button id="triggerPriceCheck" class="price-check-btn">🔍 Check Prices Now</button>
          <button id="testNotificationBtn" class="test-btn">🔔 Test Notifications</button>
          <p class="last-updated">Last updated: ${new Date(data.metadata.lastUpdated).toLocaleString()}</p>
        </div>
      </div>
    `;

    // Add refresh functionality
    const refreshButton = document.getElementById('refresh-dashboard');
    if (refreshButton) {
      refreshButton.onclick = () => {
        chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
          const authStatus = result[TRUFARE_AUTH_STATUS_KEY];
          if (authStatus && authStatus.accessToken) {
            loadDashboardData(authStatus.accessToken);
          }
        });
      };
    }

    // Add price monitoring functionality
    const triggerPriceCheck = document.getElementById('triggerPriceCheck');
    if (triggerPriceCheck) {
      triggerPriceCheck.onclick = handleTriggerPriceCheck;
    }

    // Add notification test functionality
    const testNotificationBtn = document.getElementById('testNotificationBtn');
    if (testNotificationBtn) {
      testNotificationBtn.onclick = handleTestNotification;
    }
    
    // Add elegant untrack functionality
    setupUntrackEventHandlers();
  };

  // Initial load: Read auth status from chrome.storage.local
  chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
    if (chrome.runtime.lastError) {
      console.error("Error getting initial auth status from storage:", chrome.runtime.lastError.message);
      setAuthStatus(null); // Default to not authenticated
    } else if (result[TRUFARE_AUTH_STATUS_KEY]) {
      const storedAuth = result[TRUFARE_AUTH_STATUS_KEY];
      console.log("Initial auth status from storage:", storedAuth);
      
      // Check if the stored token is still valid (simple expiration check)
      if (storedAuth.isAuthenticated && storedAuth.expiresAt) {
        const now = Math.floor(Date.now() / 1000);
        const expiresAt = storedAuth.expiresAt;
        
        if (now < expiresAt) {
          console.log("[Dashboard] Stored session is still valid");
          updateUI(storedAuth);
          // Optionally sync with backend to ensure profile is up to date
          if (storedAuth.accessToken) {
            syncBackendSession(storedAuth.accessToken);
          }
        } else {
          console.log("[Dashboard] Stored session has expired, clearing...");
          setAuthStatus(null);
        }
      } else {
        updateUI(storedAuth);
      }
    } else {
      console.log("No initial auth status in storage.");
      setAuthStatus(null);
    }
  });
  
  // Listen for changes in chrome.storage.local (e.g., if another part of the extension changes auth status)
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes[TRUFARE_AUTH_STATUS_KEY]) {
      const newAuthStatus = changes[TRUFARE_AUTH_STATUS_KEY].newValue;
      console.log('Auth status changed in chrome.storage, updating UI:', newAuthStatus);
      updateUI(newAuthStatus);
    }
  });

  // Listen for custom dashboard refresh events
  window.addEventListener('refreshDashboard', (event) => {
    console.log('[Dashboard] Received refresh event, reloading data...');
    loadDashboardData(event.detail);
  });

});

/**
 * Setup elegant untrack event handlers
 */
function setupUntrackEventHandlers() {
  // Apply inline styles to all untrack buttons as safety fallback
  const untrackButtons = document.querySelectorAll('.untrack-action-btn');
  untrackButtons.forEach(button => {
    button.style.cssText = `
      background: linear-gradient(135deg, #10b981, #059669) !important;
      color: white !important;
      border: none !important;
      padding: 12px 20px !important;
      border-radius: 8px !important;
      font-size: 13px !important;
      font-weight: 500 !important;
      cursor: pointer !important;
      transition: all 0.3s ease !important;
      opacity: 1 !important;
      transform: translateY(0) !important;
      box-shadow: 0 2px 4px rgba(16, 185, 129, 0.2) !important;
      width: 100% !important;
      margin-top: 20px !important;
      text-decoration: none !important;
      outline: none !important;
    `;
  });

  // Handle untrack action button clicks with duplicate prevention
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('untrack-action-btn')) {
      e.preventDefault();
      e.stopPropagation();
      
      // PREVENT DUPLICATE REQUESTS: Disable button immediately
      if (e.target.disabled) {
        console.log('Untrack button already disabled, ignoring click');
        return;
      }
      
      const eventId = e.target.getAttribute('data-event-id');
      const eventName = e.target.getAttribute('data-event-name');
      
      console.log('Untrack action button clicked:', { eventId, eventName });
      
      if (eventId && eventName) {
        // Disable button to prevent duplicate clicks
        e.target.disabled = true;
        e.target.style.opacity = '0.6';
        e.target.textContent = 'Untracking...';
        
        handleUntrackEvent(eventId, eventName);
      } else {
        console.error('Missing event ID or name for untrack operation');
      }
    }
  });
}

/**
 * Safe modal removal with multiple fallbacks
 */
function safeRemoveModal(modal) {
  try {
    // Remove modal with multiple safety checks
    if (modal && document.body.contains(modal)) {
      document.body.removeChild(modal);
      console.log('✅ Modal removed successfully');
    } else if (modal) {
      modal.remove(); // Alternative removal method
      console.log('✅ Modal removed via remove() method');
    }
    
    // Additional cleanup: remove any lingering modals by class
    const allModals = document.querySelectorAll('.untrack-modal');
    allModals.forEach(m => {
      if (document.body.contains(m)) {
        document.body.removeChild(m);
      }
    });
    
  } catch (error) {
    console.log('Modal removal error (non-critical):', error);
  }
}

/**
 * Handle untrack event with elegant confirmation
 */
async function handleUntrackEvent(eventId, eventName) {
  // Create elegant confirmation modal
  const modal = createUntrackModal(eventName);
  document.body.appendChild(modal);
  
  // Handle modal actions
  modal.querySelector('.confirm-untrack').onclick = async () => {
    try {
      modal.querySelector('.modal-content').innerHTML = `
        <div class="modal-loading">
          <div class="loading-spinner"></div>
          <p>Untracking event...</p>
        </div>
      `;
      
      await untrackEventAPI(eventId);
      
      // Success - remove modal and refresh dashboard
      safeRemoveModal(modal);
      
      // Show success notification
      showUntrackSuccessNotification(eventName);
      
      // Refresh dashboard data automatically
      refreshDashboard();
      
    } catch (error) {
      console.error('Error untracking event:', error);
      
      // Show error in modal
      modal.querySelector('.modal-content').innerHTML = `
        <div class="modal-error">
          <h3>❌ Error</h3>
          <p>Failed to untrack event. Please try again.</p>
          <div class="modal-actions">
            <button class="cancel-btn">Close</button>
          </div>
        </div>
      `;
      
      modal.querySelector('.cancel-btn').onclick = () => {
        safeRemoveModal(modal);
      };
    }
  };
  
  modal.querySelector('.cancel-untrack').onclick = () => {
    safeRemoveModal(modal);
  };
  
  // Close on background click
  modal.onclick = (e) => {
    if (e.target === modal) {
      safeRemoveModal(modal);
    }
  };
}

/**
 * Create elegant untrack confirmation modal
 */
function createUntrackModal(eventName) {
  const modal = document.createElement('div');
  modal.className = 'untrack-modal';
  modal.innerHTML = `
    <div class="modal-content">
      <h3>🗑️ Untrack Event</h3>
      <p>Are you sure you want to stop tracking <strong>"${eventName}"</strong>?</p>
      <p class="modal-subtitle">This will remove it from your fee transparency dashboard and cannot be undone.</p>
      <div class="modal-actions">
        <button class="cancel-untrack">Cancel</button>
        <button class="confirm-untrack">Untrack Event</button>
      </div>
    </div>
  `;
  return modal;
}

/**
 * API call to untrack event with enhanced error handling
 */
async function untrackEventAPI(eventId) {
  const authStatus = await getAuthStatus();
  
  if (!authStatus || !authStatus.accessToken) {
    throw new Error('Not authenticated');
  }
  
  const response = await fetch(`http://localhost:3000/api/events/untrack/${eventId}`, {
    method: 'DELETE',
    headers: {
      'Authorization': `Bearer ${authStatus.accessToken}`,
      'Content-Type': 'application/json'
    }
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    
    // ENHANCED: Treat 404 as success since event is already gone
    if (response.status === 404) {
      console.log('[Untrack] Event already untracked (404), treating as success');
      return { 
        success: true, 
        message: 'Event was already untracked',
        alreadyUntracked: true 
      };
    }
    
    throw new Error(errorData.message || 'Failed to untrack event');
  }
  
  return await response.json();
}

/**
 * Show elegant success notification for untrack
 */
function showUntrackSuccessNotification(eventName) {
  const notification = document.createElement('div');
  notification.className = 'untrack-success-notification';
  notification.innerHTML = `
    <div class="notification-content">
      ✅ <strong>"${eventName}"</strong> untracked successfully
    </div>
  `;
  
  document.body.appendChild(notification);
  
  // Add show class for animation
  setTimeout(() => notification.classList.add('show'), 100);
  
  // Remove after 3 seconds
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => document.body.removeChild(notification), 300);
  }, 3000);
}

/**
 * Handle manual price check trigger
 */
async function handleTriggerPriceCheck() {
  try {
    const triggerBtn = document.getElementById('triggerPriceCheck');
    if (triggerBtn) {
      triggerBtn.textContent = 'Checking...';
      triggerBtn.disabled = true;
    }

    console.log('🔍 Triggering manual price check...');
    
    // Send message to background script
    const response = await chrome.runtime.sendMessage({
      type: 'TRIGGER_PRICE_CHECK'
    });

    if (response.success) {
      console.log('✅ Price check completed successfully');
      
      // Update button
      if (triggerBtn) {
        triggerBtn.textContent = '✅ Check Complete';
        setTimeout(() => {
          triggerBtn.textContent = 'Check Prices Now';
          triggerBtn.disabled = false;
        }, 2000);
      }

      // Note: Dashboard will auto-refresh from storage changes if needed

    } else {
      throw new Error(response.error || 'Price check failed');
    }

  } catch (error) {
    console.error('❌ Error triggering price check:', error);
    
    const triggerBtn = document.getElementById('triggerPriceCheck');
    if (triggerBtn) {
      triggerBtn.textContent = '❌ Error';
      setTimeout(() => {
        triggerBtn.textContent = 'Check Prices Now';
        triggerBtn.disabled = false;
      }, 2000);
    }
  }
}

/**
 * Handle test notification
 */
async function handleTestNotification() {
  try {
    const testBtn = document.getElementById('testNotificationBtn');
    if (testBtn) {
      testBtn.textContent = 'Testing...';
      testBtn.disabled = true;
    }

    console.log('🧪 Testing notification system...');
    
    // Send message to background script to test notifications
    const response = await chrome.runtime.sendMessage({
      type: 'GET_NOTIFICATIONS'
    });

    if (response.success) {
      console.log('✅ Notification test completed');
      
      if (testBtn) {
        testBtn.textContent = '✅ Test Complete';
        setTimeout(() => {
          testBtn.textContent = '🔔 Test Notifications';
          testBtn.disabled = false;
        }, 2000);
      }

    } else {
      throw new Error(response.error || 'Notification test failed');
    }

  } catch (error) {
    console.error('❌ Error testing notifications:', error);
    
    const testBtn = document.getElementById('testNotificationBtn');
    if (testBtn) {
      testBtn.textContent = '❌ Error';
      setTimeout(() => {
        testBtn.textContent = '🔔 Test Notifications';
        testBtn.disabled = false;
      }, 2000);
    }
  }
} 