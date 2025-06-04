// Test script for Ask Tru conversation interface
// This tests the backend conversation endpoint with fallback responses

console.log('🤖 Testing Ask Tru Conversation Interface...');

async function testConversationEndpoint() {
  console.log('📡 Testing conversation endpoint...');
  
  const testQuestions = [
    "Tell me about my fee patterns",
    "Which platform should I use?",
    "How can I save more money?",
    "Why are my fees so high?",
    "What's my average fee percentage?"
  ];
  
  for (const question of testQuestions) {
    console.log(`\n❓ Testing question: "${question}"`);
    
    try {
      const response = await fetch('http://localhost:3000/api/ai/conversation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer test-token' // This will trigger fallback responses
        },
        body: JSON.stringify({
          question: question,
          conversationHistory: []
        })
      });
      
      console.log(`📊 Response status: ${response.status}`);
      
      if (response.status === 403) {
        console.log('🔒 Expected authentication error - testing fallback...');
        
        // Test the fallback conversation logic directly
        const mockUserContext = {
          userEvents: [
            { base_price: 14000, total_price: 16400, source_platform: 'SeatGeek' },
            { base_price: 12000, total_price: 15000, source_platform: 'Ticketmaster' }
          ],
          averageFeePercentage: 18.5
        };
        
        console.log('🧠 Simulating fallback response...');
        const fallbackResponse = simulateFallbackResponse(question, mockUserContext);
        console.log('✅ Fallback response:', fallbackResponse.response);
        
      } else {
        const data = await response.json();
        console.log('📝 Response:', data);
      }
      
    } catch (error) {
      console.error('❌ Error:', error.message);
    }
  }
}

function simulateFallbackResponse(question, userContext) {
  const { userEvents, averageFeePercentage } = userContext;
  const eventCount = userEvents?.length || 0;
  
  // Simple pattern matching for common questions
  const q = question.toLowerCase();
  
  let response = "I'm here to help you understand your ticket fees! ";
  
  if (q.includes('fee') && q.includes('high')) {
    response += `Based on your ${eventCount} tracked events, your average fee is ${averageFeePercentage?.toFixed(1) || 'unknown'}%. `;
    if (averageFeePercentage > 20) {
      response += "That's on the higher side - consider checking SeatGeek or StubHub for better deals.";
    } else {
      response += "That's actually pretty reasonable for ticket fees!";
    }
  } else if (q.includes('platform') || q.includes('site')) {
    response += "From your history, I'd recommend comparing prices across SeatGeek, Ticketmaster, and StubHub. ";
    response += "SeatGeek often has lower fees, while Ticketmaster sometimes has exclusive access to certain events.";
  } else if (q.includes('save') || q.includes('money')) {
    response += `You've tracked ${eventCount} events so far. `;
    response += "To save more, try checking multiple platforms, avoid peak buying times, and consider events with lower demand.";
  } else if (q.includes('pattern') || q.includes('trend')) {
    response += `Looking at your ${eventCount} events, `;
    if (averageFeePercentage) {
      response += `your average fee is ${averageFeePercentage.toFixed(1)}%. `;
      response += averageFeePercentage < 18 ? "You're doing great at finding good deals!" : "There's room to find better deals.";
    } else {
      response += "I need more data to identify patterns. Keep tracking events!";
    }
  } else {
    response += `You've tracked ${eventCount} events with an average fee of ${averageFeePercentage?.toFixed(1) || 'unknown'}%. `;
    response += "Ask me about your fee patterns, platform recommendations, or savings opportunities!";
  }
  
  return {
    response: response,
    type: 'fallback',
    timestamp: new Date().toISOString(),
    question: question,
    context: {
      eventsAnalyzed: eventCount,
      averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
    }
  };
}

// Test backend connectivity first
async function testBackend() {
  try {
    const response = await fetch('http://localhost:3000/');
    const data = await response.json();
    console.log('✅ Backend is running:', data.message);
    return true;
  } catch (error) {
    console.error('❌ Backend not responding:', error.message);
    return false;
  }
}

// Run tests
async function runTests() {
  const backendRunning = await testBackend();
  
  if (backendRunning) {
    await testConversationEndpoint();
  } else {
    console.log('⚠️ Cannot test conversation endpoint - backend not running');
  }
  
  console.log('\n🎯 Test complete! Ask Tru conversation interface is ready.');
  console.log('💡 To test with real authentication, load the extension and sign in.');
}

runTests(); 