/**
 * AI Service Test Script
 * Tests the basic AI functionality without authentication
 */

// Quick test script for AI service functionality
const aiService = require('./backend/services/aiService.js');

async function testAIService() {
  console.log('🧪 Testing AI Service...');
  
  // Mock event data for testing
  const mockEventData = {
    eventTitle: 'Taylor Swift - The Eras Tour',
    venue: 'MetLife Stadium',
    totalPrice: 16475, // $164.75 in cents
    basePrice: 14200,  // $142.00 in cents
    sourcePlatform: 'SeatGeek'
  };

  const mockUserHistory = [
    { totalPrice: 15000, basePrice: 12500, sourcePlatform: 'Ticketmaster' },
    { totalPrice: 18000, basePrice: 15000, sourcePlatform: 'SeatGeek' },
    { totalPrice: 12000, basePrice: 10000, sourcePlatform: 'StubHub' }
  ];

  try {
    console.log('📊 Testing basic fee comparison...');
    const feeComparison = await aiService.basicFeeComparison(mockUserHistory, mockEventData);
    console.log('✅ Fee Comparison Result:', feeComparison);

    console.log('💰 Testing value assessment...');
    const valueAssessment = await aiService.simpleValueAssessment(mockEventData, mockUserHistory);
    console.log('✅ Value Assessment Result:', valueAssessment);

    console.log('💡 Testing recommendations...');
    const recommendations = await aiService.basicRecommendations(mockEventData);
    console.log('✅ Recommendations Result:', recommendations);

    console.log('🎉 All AI service tests passed!');
    
  } catch (error) {
    console.error('❌ AI service test failed:', error.message);
  }
}

testAIService();

// AI Service Test Script
// Copy and paste this into the browser console (NOT service worker console)

chrome.storage.local.get('trufareAuthStatus', async (result) => {
  const authStatus = result.trufareAuthStatus;
  console.log('🔍 Auth Status:', authStatus);
  
  if (authStatus?.accessToken) {
    console.log('✅ Access Token found, testing AI endpoint...');
    
    try {
      const response = await fetch('http://localhost:3000/api/ai/quick-insight', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authStatus.accessToken}`
        },
        body: JSON.stringify({
          eventData: {
            base_price: 4500,
            total_price: 4812,
            source_platform: 'SeatGeek'
          }
        })
      });
      
      const data = await response.json();
      console.log('🧠 AI Response:', response.status, data);
      
      if (response.ok) {
        console.log('✅ AI Service working correctly!');
        console.log('🎯 Badge:', data.data?.badge);
        console.log('💡 Message:', data.data?.message);
      } else {
        console.log('❌ AI Service error:', data);
      }
    } catch (error) {
      console.error('❌ AI Test Error:', error);
    }
  } else {
    console.log('❌ No access token found - please sign in to dashboard first');
  }
}); 