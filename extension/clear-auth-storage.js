// Quick script to clear extension auth storage
// Run this in the extension popup console (F12 on popup)

chrome.storage.local.clear(() => {
  console.log('✅ Extension storage cleared');
});

chrome.storage.session.clear(() => {
  console.log('✅ Session storage cleared');
});

// Clear any cached auth tokens
chrome.identity.clearAllCachedAuthTokens(() => {
  console.log('✅ Auth tokens cleared');
});

console.log('🔄 All auth data cleared - try signing in again');

// Also clear any Supabase auth state if present
localStorage.removeItem('sb-hzpjdpgdkotrsalazlkw-auth-token');
console.log('✅ Supabase tokens cleared');
