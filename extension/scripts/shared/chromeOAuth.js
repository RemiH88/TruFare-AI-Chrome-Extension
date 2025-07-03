// Chrome Extension OAuth Handler for Supabase Integration
// This handles the Chrome-specific OAuth flow and bridges it with Supabase

export class ChromeOAuthHandler {
  constructor(supabaseClient) {
    this.supabase = supabaseClient;
    console.log('[ChromeOAuth] Initialized for Chrome Extension OAuth');
  }

  /**
   * Initiates Google Sign-In using Chrome's identity API
   * @returns {Promise<{user: Object, session: Object} | {error: string}>}
   */
  async signInWithGoogle() {
    try {
      console.log('[ChromeOAuth] Starting Google Sign-In flow...');
      
      // Step 1: Get Google access token using Chrome's getAuthToken method
      const accessToken = await this.getGoogleAccessToken();
      if (!accessToken) {
        throw new Error('No access token received from Google OAuth flow');
      }

      console.log('[ChromeOAuth] Received access token from Google');

      // Step 2: Get user info from Google API
      const userInfo = await this.getGoogleUserInfo(accessToken);
      console.log('[ChromeOAuth] Retrieved user info from Google:', userInfo);

      // Step 3: Authenticate with our backend to get a proper Supabase JWT
      const backendResponse = await fetch('https://trufare-ai-chrome-extension-production.up.railway.app/api/auth/chrome-extension', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          access_token: accessToken,
          user_info: userInfo
        })
      });

      if (!backendResponse.ok) {
        const errorData = await backendResponse.json();
        throw new Error(`Backend authentication failed: ${errorData.message || backendResponse.status}`);
      }

      const backendData = await backendResponse.json();
      console.log('[ChromeOAuth] Backend authentication successful:', backendData);
      
      if (backendData.session && backendData.session.user && backendData.session.access_token) {
        // Now we have a proper Supabase JWT token from our backend
        console.log('[ChromeOAuth] Received valid Supabase JWT from backend');
        
        // Create a session-like object that mimics Supabase's session structure
        const sessionData = {
          user: backendData.session.user,
          session: {
            access_token: backendData.session.access_token, // This is now a proper Supabase JWT
            refresh_token: backendData.session.refresh_token,
            expires_in: backendData.session.expires_in,
            expires_at: backendData.session.expires_at,
            token_type: backendData.session.token_type || 'bearer',
            user: backendData.session.user
          }
        };

        console.log('[ChromeOAuth] Successfully created session data for extension');
        return { 
          user: sessionData.user,
          session: sessionData.session,
          error: null 
        };
      } else {
        throw new Error('Backend did not return valid session data');
      }

    } catch (error) {
      console.error('[ChromeOAuth] Sign-in failed:', error);
      return { error: error.message };
    }
  }

  /**
   * Get Google OAuth access token using Chrome's getAuthToken method
   * @returns {Promise<string>}
   */
  async getGoogleAccessToken() {
    // First try the normal method
    try {
      return await this.getGoogleAccessTokenNormal();
    } catch (error) {
      console.warn('[ChromeOAuth] Normal getAuthToken failed, trying fallback method:', error.message);
      
      // If normal method fails with the "{0}" error, try the fallback
      if (error.message.includes('bad client id: {0}') || error.message.includes('{0}')) {
        console.log('[ChromeOAuth] Detected Chrome 136 bug, using launchWebAuthFlow fallback...');
        return await this.getGoogleAccessTokenFallback();
      }
      
      throw error;
    }
  }

  /**
   * Normal Chrome identity method (currently broken in Chrome 136)
   * @returns {Promise<string>}
   */
  async getGoogleAccessTokenNormal() {
    return new Promise((resolve, reject) => {
      console.log('[ChromeOAuth] Requesting access token using chrome.identity.getAuthToken...');
      
      // First, try to get any cached token and remove it to force a fresh one
      chrome.identity.getAuthToken({ interactive: false }, (cachedToken) => {
        if (cachedToken) {
          console.log('[ChromeOAuth] Found cached token, removing to force fresh token...');
          chrome.identity.removeCachedAuthToken({ token: cachedToken }, () => {
            // Now get a fresh token
            this.getFreshToken(resolve, reject);
          });
        } else {
          // No cached token, get fresh token directly
          this.getFreshToken(resolve, reject);
        }
      });
    });
  }

  /**
   * Helper method to get a fresh token
   */
  getFreshToken(resolve, reject) {
    chrome.identity.getAuthToken(
      { 
        interactive: true
      },
      (token) => {
        if (chrome.runtime.lastError) {
          console.error('[ChromeOAuth] Chrome identity error:', chrome.runtime.lastError.message);
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }

        if (!token) {
          reject(new Error('No access token received from chrome.identity.getAuthToken'));
          return;
        }

        console.log('[ChromeOAuth] Successfully received fresh access token');
        resolve(token);
      }
    );
  }

  /**
   * Fallback method using launchWebAuthFlow (workaround for Chrome 136 bug)
   * @returns {Promise<string>}
   */
  async getGoogleAccessTokenFallback() {
    return new Promise((resolve, reject) => {
      console.log('[ChromeOAuth] Using launchWebAuthFlow fallback...');
      
      const clientId = '601836506064-lkn03j04c3elgb2lhp1podo1lg67bm4i.apps.googleusercontent.com';
      const redirectUri = `https://${chrome.runtime.id}.chromiumapp.org/`;
      const scope = 'openid email profile';
      
      const authUrl = `https://accounts.google.com/oauth/authorize?` +
        `client_id=${encodeURIComponent(clientId)}&` +
        `response_type=token&` +
        `redirect_uri=${encodeURIComponent(redirectUri)}&` +
        `scope=${encodeURIComponent(scope)}`;

      chrome.identity.launchWebAuthFlow(
        {
          url: authUrl,
          interactive: true
        },
        (responseUrl) => {
          if (chrome.runtime.lastError) {
            console.error('[ChromeOAuth] launchWebAuthFlow error:', chrome.runtime.lastError.message);
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }

          if (!responseUrl) {
            reject(new Error('No response URL from launchWebAuthFlow'));
            return;
          }

          // Extract access token from the response URL
          const urlParams = new URLSearchParams(responseUrl.split('#')[1]);
          const accessToken = urlParams.get('access_token');

          if (!accessToken) {
            reject(new Error('No access token found in response URL'));
            return;
          }

          console.log('[ChromeOAuth] Successfully received access token via fallback method');
          resolve(accessToken);
        }
      );
    });
  }

  /**
   * Get user information from Google API
   * @param {string} accessToken 
   * @returns {Promise<Object>}
   */
  async getGoogleUserInfo(accessToken) {
    const userInfoUrl = 'https://www.googleapis.com/oauth2/v2/userinfo';
    
    const response = await fetch(userInfoUrl, {
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to get user info: ${response.status}`);
    }

    return await response.json();
  }

  /**
   * Sign out from both Chrome identity and Supabase
   * @returns {Promise<{error?: string}>}
   */
  async signOut() {
    try {
      console.log('[ChromeOAuth] Signing out...');
      
      // First, sign out from Supabase (this clears any local session data)
      const { error } = await this.supabase.auth.signOut();
      
      if (error) {
        console.error('[ChromeOAuth] Supabase sign-out error:', error);
        return { error: error.message };
      }

      // Then, remove cached auth token from Chrome
      return new Promise((resolve) => {
        chrome.identity.getAuthToken({ interactive: false }, (token) => {
          if (token) {
            chrome.identity.removeCachedAuthToken({ token }, () => {
              console.log('[ChromeOAuth] Successfully signed out and cleared cached token');
              resolve({});
            });
          } else {
            console.log('[ChromeOAuth] Successfully signed out (no cached token to clear)');
            resolve({});
          }
        });
      });

    } catch (error) {
      console.error('[ChromeOAuth] Sign-out exception:', error);
      return { error: error.message };
    }
  }
} 