const aiService = require('./backend/services/aiService.js');

async function quickTest() {
  console.log('🧪 Testing AI Service...');
  
  const mockEventData = {
    event_title: 'Taylor Swift - The Eras Tour',
    venue: 'MetLife Stadium',
    total_price: 16475,
    base_price: 14200,
    source_platform: 'SeatGeek',
    fee_percentage: ((16475 - 14200) / 14200) * 100
  };

  try {
    console.log('💡 Testing quick assessment...');
    const result = await aiService.simpleValueAssessment(mockEventData, {});
    console.log('✅ Result:', result);
    console.log('🎉 AI Service is working!');
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

quickTest(); 