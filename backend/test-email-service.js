const emailService = require('./services/emailService');

/**
 * Test script for TruFare Email Service
 * Tests all three welcome emails and basic functionality
 */

async function testEmailService() {
  console.log('🧪 Testing TruFare Email Service...\n');
  
  // Test email address (replace with your email for testing)
  const testEmail = 'remihudson88@gmail.com'; // Your actual email for testing
  const testUserName = 'Remi';
  
  try {
    // Test 1: Basic test email
    console.log('📧 Test 1: Sending basic test email...');
    const testResult = await emailService.sendTestEmail(testEmail);
    console.log('Result:', testResult);
    console.log('');
    
    // Test 2: Welcome Email #1 (Day 0)
    console.log('📧 Test 2: Sending Welcome Email #1 (Day 0)...');
    const welcome1Result = await emailService.sendWelcomeSeriesEmail1(testEmail, testUserName);
    console.log('Result:', welcome1Result);
    console.log('');
    
    // Test 3: Welcome Email #2 (Day 3) - Vivid Seats Education
    console.log('📧 Test 3: Sending Welcome Email #2 (Day 3) - Platform Guide...');
    const welcome2Result = await emailService.sendWelcomeSeriesEmail2(testEmail, testUserName);
    console.log('Result:', welcome2Result);
    console.log('');
    
    // Test 4: Welcome Email #3 (Day 7) - AI Features
    console.log('📧 Test 4: Sending Welcome Email #3 (Day 7) - AI Features...');
    const welcome3Result = await emailService.sendWelcomeSeriesEmail3(testEmail, testUserName);
    console.log('Result:', welcome3Result);
    console.log('');
    
    // Test 5: Schedule follow-up emails (placeholder)
    console.log('📧 Test 5: Testing follow-up email scheduling...');
    const scheduleResult = await emailService.scheduleFollowUpEmails('test-user-123', testEmail, testUserName);
    console.log('Result:', scheduleResult);
    console.log('');
    
    console.log('✅ All email service tests completed!');
    console.log('📬 Check your inbox for the test emails.');
    
  } catch (error) {
    console.error('❌ Email service test failed:', error);
  }
}

// Run the test
testEmailService(); 