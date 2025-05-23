import { supabase } from '../scripts/shared/supabaseClient.js';

console.log("Dashboard script loaded.");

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
  const setAuthStatus = (userObject) => {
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
        console.error('Error setting auth status in chrome.storage:', chrome.runtime.lastError.message);
      } else {
        console.log('Auth status saved to chrome.storage:', authStatusToStore);
        updateUI(authStatusToStore); // Update UI after successful storage
      }
    });
  };

  const handleSignIn = async () => {
    console.log("Attempting Google Sign-In...");
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
      });
      if (error) {
        console.error("Error during signInWithOAuth:", error.message);
        alert(`Sign-in failed: ${error.message}`);
        setAuthStatus(null); // Ensure UI reflects failed state
      }
      // onAuthStateChange will handle UI updates, backend sync, and chrome.storage update
    } catch (err) {
      console.error("Exception during signInWithOAuth:", err);
      alert(`Sign-in exception: ${err.message || err}`);
      setAuthStatus(null); // Ensure UI reflects failed state
    }
  };

  const handleSignOut = async () => {
    console.log("Attempting Sign-Out...");
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Error during signOut:", error.message);
      alert(`Sign-out failed: ${error.message}`);
    } else {
      console.log("Sign-out successful.");
      // onAuthStateChange will set authStatus to null and update storage
    }
  };

  if (signInButton) signInButton.onclick = handleSignIn;
  if (signOutButton) signOutButton.onclick = handleSignOut;

  const syncBackendSession = async (token) => {
    if (!token) {
      console.log('No token available, skipping backend sync.');
      return;
    }
    console.log('Syncing session with backend...');
    try {
      const response = await fetch('http://localhost:3001/api/auth/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });
      const responseData = await response.json();
      if (!response.ok) {
        console.error('Backend session sync failed:', responseData.message || response.statusText);
      } else {
        console.log('Backend session sync successful:', responseData);
      }
    } catch (error) {
      console.error('Error calling backend /api/auth/session:', error);
    }
  };

  // Initial load: Read auth status from chrome.storage.local
  chrome.storage.local.get(TRUFARE_AUTH_STATUS_KEY, (result) => {
    if (chrome.runtime.lastError) {
      console.error("Error getting initial auth status from storage:", chrome.runtime.lastError.message);
      setAuthStatus(null); // Default to not authenticated
    } else if (result[TRUFARE_AUTH_STATUS_KEY]) {
      console.log("Initial auth status from storage:", result[TRUFARE_AUTH_STATUS_KEY]);
      updateUI(result[TRUFARE_AUTH_STATUS_KEY]);
      // Optionally, verify with Supabase if it's been too long or if critical
      // supabase.auth.getSession().then(({data: {session}}) => if session doesn't match, update storage)
    } else {
      console.log("No initial auth status in storage. Will rely on onAuthStateChange or getSession.");
      // Attempt to get current session from Supabase as a fallback if not in storage
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session) {
          setAuthStatus(session.user);
          await syncBackendSession(session.access_token);
        } else {
          setAuthStatus(null);
        }
      });
    }
  });

  // Listen for Supabase auth state changes
  supabase.auth.onAuthStateChange(async (event, session) => {
    console.log("Supabase auth state changed:", event, session);
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      if (session && session.user) {
        setAuthStatus(session.user);
        await syncBackendSession(session.access_token);
      } else {
        setAuthStatus(null);
      }
    } else if (event === 'SIGNED_OUT') {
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