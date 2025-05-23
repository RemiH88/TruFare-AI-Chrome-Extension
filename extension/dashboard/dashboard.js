import { supabase } from '../scripts/shared/supabaseClient.js';
import { ChromeOAuthHandler } from '../scripts/shared/chromeOAuth.js';

console.log("Dashboard script loaded.");

// Initialize Chrome OAuth handler
const chromeOAuth = new ChromeOAuthHandler(supabase);

const TRUFARE_AUTH_STATUS_KEY = 'trufareAuthStatus';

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

  const updateUI = (authStatus) => {
    if (authStatus && authStatus.isAuthenticated && authStatus.email) {
      statusText.textContent = "Authenticated";
      userEmailDisplay.textContent = `Signed in as: ${authStatus.email}`;
      signInButton.style.display = 'none';
      signOutButton.style.display = 'block';
    } else {
      statusText.textContent = "Not Authenticated";
      userEmailDisplay.textContent = '';
      signInButton.style.display = 'block';
      signOutButton.style.display = 'none';
    }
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
    try {
      // Use our Chrome-specific OAuth handler
      const result = await chromeOAuth.signInWithGoogle();

      if (result.error) {
        console.error("[Dashboard] Chrome OAuth Sign-In failed:", result.error);
        alert(`Sign-in failed: ${result.error}`);
        setAuthStatus(null);
      } else if (result.user && result.session) {
        console.log("[Dashboard] Chrome OAuth Sign-In successful:", result.user);
        
        // Store the authentication status with the proper Supabase JWT
        setAuthStatus(result.user, result.session);
        
        // Sync with backend using the proper Supabase JWT
        await syncBackendSession(result.session.access_token);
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

  const syncBackendSession = async (supabaseJWT) => {
    if (!supabaseJWT) {
      console.log('No Supabase JWT available, skipping backend sync.');
      return;
    }
    console.log('[Dashboard] Syncing session with backend using Supabase JWT...');
    try {
      const response = await fetch('http://localhost:3000/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseJWT}`, // Now using proper Supabase JWT
        },
      });
      const responseData = await response.json();
      if (!response.ok) {
        console.error('[Dashboard] Backend session sync failed:', responseData.message || response.statusText);
      } else {
        console.log('[Dashboard] Backend session sync successful:', responseData);
      }
    } catch (error) {
      console.error('[Dashboard] Error calling backend /api/auth/session:', error);
    }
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

}); 