/**
 * Complete AI Flow Test
 * Tests the entire AI insights pipeline: Backend → Extension → UI
 */

console.log('🧪 Testing Complete AI Insights Flow...');

// Test 1: Backend AI Service
async function testBackendAI() {
  console.log('\n📡 Testing Backend AI Service...');
  
  try {
    const response = await fetch('http://localhost:3000/api/ai/quick-insight', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer test-token' // This will fail auth but test the endpoint
      },
      body: JSON.stringify({
        eventData: {
          base_price: 14200,
          total_price: 16475,
          source_platform: 'SeatGeek'
        }
      })
    });
    
    console.log('📊 Backend Response Status:', response.status);
    const data = await response.json();
    console.log('📊 Backend Response:', data);
    
    if (response.status === 401) {
      console.log('✅ Backend AI endpoint is accessible (auth required as expected)');
      return true;
    } else if (response.ok) {
      console.log('✅ Backend AI endpoint working perfectly!');
      return true;
    } else {
      console.log('❌ Backend AI endpoint error');
      return false;
    }
  } catch (error) {
    console.error('❌ Backend AI test failed:', error.message);
    return false;
  }
}

// Test 2: AI Service Functions
async function testAIServiceFunctions() {
  console.log('\n🤖 Testing AI Service Functions...');
  
  try {
    const aiService = require('./backend/services/aiService.js');
    
    const mockEventData = {
      event_title: 'Test Event',
      venue: 'Test Venue',
      total_price: 16475,
      base_price: 14200,
      source_platform: 'SeatGeek',
      fee_percentage: ((16475 - 14200) / 14200) * 100
    };
    
    // Test basic functions
    const assessment = await aiService.simpleValueAssessment(mockEventData, {});
    console.log('✅ Value Assessment:', assessment);
    
    const comparison = await aiService.basicFeeComparison([], mockEventData);
    console.log('✅ Fee Comparison:', comparison);
    
    const recommendations = await aiService.basicRecommendations(mockEventData);
    console.log('✅ Recommendations:', recommendations);
    
    return true;
  } catch (error) {
    console.error('❌ AI Service Functions test failed:', error.message);
    return false;
  }
}

// Test 3: Extension Integration (Browser Console Test)
function generateBrowserTest() {
  console.log('\n🌐 Browser Console Test (Copy and paste this into browser console):');
  console.log('=====================================');
  
  const browserTestCode = `
// AI Insights Browser Test
console.log('🧪 Testing AI Insights in Browser...');

// Check if extension is loaded
if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
  console.log('✅ Chrome extension context available');
  
  // Check auth status
  chrome.storage.local.get('trufareAuthStatus', async (result) => {
    const authStatus = result.trufareAuthStatus;
    console.log('🔍 Auth Status:', authStatus);
    
    if (authStatus?.accessToken) {
      console.log('✅ Access token found, testing AI endpoint...');
      
      try {
        const response = await fetch('http://localhost:3000/api/ai/quick-insight', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': \`Bearer \${authStatus.accessToken}\`
          },
          body: JSON.stringify({
            eventData: {
              base_price: 14200,
              total_price: 16475,
              source_platform: 'SeatGeek'
            }
          })
        });
        
        const data = await response.json();
        console.log('🧠 AI Response:', response.status, data);
        
        if (response.ok && data.data) {
          console.log('✅ AI Service working correctly!');
          console.log('🎯 Badge:', data.data.badge);
          console.log('💡 Message:', data.data.message);
          console.log('📊 Fee Category:', data.data.category);
          
          // Test badge display
          const badge = document.getElementById('trufare-ai-badge');
          if (badge) {
            console.log('✅ AI badge element found');
            badge.textContent = data.data.badge;
            badge.style.display = 'block';
            badge.style.background = 'linear-gradient(135deg, #FF8A00 0%, #E67300 100%)';
            console.log('✅ AI badge displayed manually');
          } else {
            console.log('❌ AI badge element not found');
          }
        } else {
          console.log('❌ AI Service error:', data);
        }
      } catch (error) {
        console.error('❌ AI Test Error:', error);
      }
    } else {
      console.log('❌ No access token found - please sign in to dashboard first');
      console.log('💡 Open the TruFare dashboard and sign in, then run this test again');
    }
  });
} else {
  console.log('❌ Chrome extension context not available');
  console.log('💡 Make sure you are running this in a webpage with the TruFare extension loaded');
}
`;
  
  console.log(browserTestCode);
  console.log('=====================================');
}

// Run all tests
async function runAllTests() {
  console.log('🚀 Starting Complete AI Flow Tests...');
  
  const backendTest = await testBackendAI();
  const serviceTest = await testAIServiceFunctions();
  
  console.log('\n📋 Test Results Summary:');
  console.log('Backend AI Endpoint:', backendTest ? '✅ PASS' : '❌ FAIL');
  console.log('AI Service Functions:', serviceTest ? '✅ PASS' : '❌ FAIL');
  
  if (backendTest && serviceTest) {
    console.log('\n🎉 Backend tests passed! Now test in browser:');
    generateBrowserTest();
  } else {
    console.log('\n❌ Backend tests failed. Fix backend issues first.');
  }
}

// Run the tests
runAllTests(); 