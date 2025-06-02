/**
 * TruFare Authentication Testing Script
 * 
 * Quick validation tool to ensure OAuth authentication remains functional
 * during Phase VII AI development.
 * 
 * Usage:
 * 1. Open Chrome DevTools console
 * 2. Copy and paste this entire script
 * 3. Run: testAuthentication()
 * 4. Check for any ❌ errors in the console output
 */

async function testAuthentication() {
  console.log('🔍 Testing Authentication Flow...');
  
  // Test 1: Backend CORS configuration
  try {
    const response = await fetch('http://localhost:3000/api/auth/status', {
      method: 'OPTIONS',
      headers: { 'Origin': 'chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg' }
    });
    console.log('✅ CORS preflight working');
  } catch (error) {
    console.error('❌ CORS preflight failed:', error);
  }
  
  // Test 2: Backend server status
  try {
    const response = await fetch('http://localhost:3000/');
    const data = await response.json();
    console.log('✅ Backend server responding:', data.message);
  } catch (error) {
    console.error('❌ Backend server not responding:', error);
  }
  
  // Test 3: Extension manifest validation
  if (chrome && chrome.runtime && chrome.runtime.getManifest) {
    const manifest = chrome.runtime.getManifest();
    const clientId = manifest.oauth2?.client_id;
    if (clientId === '601836506064-lkn03j04c3elgb2lhp1podo1lg67bm4i.apps.googleusercontent.com') {
      console.log('✅ OAuth client ID correct in manifest');
    } else {
      console.error('❌ OAuth client ID mismatch:', clientId);
    }
  }
  
  console.log('🔍 Authentication test complete. Check for any ❌ errors above.');
}

// Additional helper function for quick manual testing
function quickAuthCheck() {
  console.log('🔍 Quick Authentication Status Check...');
  
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.get('trufareAuthStatus', (result) => {
      const authStatus = result.trufareAuthStatus;
      if (authStatus) {
        console.log('Authentication Status:', authStatus.isAuthenticated ? 'AUTHENTICATED' : 'NOT AUTHENTICATED');
        if (authStatus.isAuthenticated) {
          console.log('User:', authStatus.email);
          console.log('Token expires:', new Date(authStatus.expiresAt * 1000).toLocaleString());
        }
      } else {
        console.log('No authentication status found in storage');
      }
    });
  } else {
    console.log('Cannot check - not in Chrome extension context');
  }
}

// Instructions
console.log('TruFare Authentication Testing Script Loaded!');
console.log('');
console.log('Available commands:');
console.log('  testAuthentication() - Run full authentication test suite');
console.log('  quickAuthCheck()     - Quick check of current auth status');
console.log('');
console.log('Run testAuthentication() to validate your system before Phase VII development'); 