// Test script to debug AI integration issue
// Run this in the extension console to test authentication and AI API calls

console.log('🔍 Testing AI Integration Issue...');

// Test 1: Check stored authentication status
chrome.storage.local.get('trufareAuthStatus', (result) => {
  const authStatus = result.trufareAuthStatus;
  console.log('📊 Current auth status:', authStatus);
  
  if (!authStatus) {
    console.error('❌ No auth status found in storage');
    return;
  }
  
  if (!authStatus.isAuthenticated) {
    console.error('❌ User not authenticated');
    return;
  }
  
  if (!authStatus.accessToken) {
    console.error('❌ No access token in auth status');
    return;
  }
  
  console.log('✅ Auth status looks good');
  console.log('🔑 Token starts with:', authStatus.accessToken.substring(0, 20) + '...');
  
  // Test 2: Test AI API call
  testAIAPICall(authStatus.accessToken);
});

async function testAIAPICall(accessToken) {
  console.log('🧠 Testing AI API call...');
  
  const testEventData = {
    base_price: 14000, // $140.00 in cents
    total_price: 16400, // $164.00 in cents
    source_platform: 'SeatGeek',
    event_title: 'Test Event',
    venue: 'Test Venue'
  };
  
  try {
    const response = await fetch('http://localhost:3000/api/ai/quick-insight', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ eventData: testEventData })
    });
    
    console.log('📡 AI API response status:', response.status);
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('❌ AI API error:', errorData);
      return;
    }
    
    const data = await response.json();
    console.log('✅ AI API success:', data);
    
    if (data.success && data.data) {
      console.log('🎯 AI Insight:', data.data.badge, '-', data.data.message);
      console.log('📊 Fee percentage:', data.data.feePercentage + '%');
    }
    
  } catch (error) {
    console.error('❌ AI API call failed:', error);
  }
}

// Test 3: Test backend connectivity
async function testBackendConnectivity() {
  console.log('🔗 Testing backend connectivity...');
  
  try {
    const response = await fetch('http://localhost:3000/');
    const data = await response.json();
    console.log('✅ Backend responsive:', data.message);
  } catch (error) {
    console.error('❌ Backend not responding:', error);
  }
}

testBackendConnectivity();

console.log('🎯 Test script loaded. Check results above.'); 