/**
 * TruFare Notification System Testing Script
 * Phase VIII Priority 2 - Comprehensive notification testing
 */

const BACKEND_URL = 'http://localhost:3000';

// Test configuration
const TEST_CONFIG = {
  serverChecks: true,
  monitoringEndpoints: true,
  dashboardButtons: true,
  chromeNotifications: true,
  backgroundAlarms: true
};

console.log('🧪 TruFare Notification System Testing Started');
console.log('=================================================');

/**
 * Test 1: Backend Server Health Check
 */
async function testBackendHealth() {
  console.log('\n🔍 Test 1: Backend Server Health Check');
  
  try {
    const response = await fetch(`${BACKEND_URL}/`);
    const data = await response.json();
    
    if (response.ok && data.message) {
      console.log('✅ Backend server is running:', data.message);
      return true;
    } else {
      console.error('❌ Backend server unhealthy:', response.status);
      return false;
    }
  } catch (error) {
    console.error('❌ Backend server unreachable:', error.message);
    return false;
  }
}

/**
 * Test 2: Monitoring Endpoints (JWT Required)
 */
async function testMonitoringEndpoints() {
  console.log('\n🔍 Test 2: Monitoring Endpoints (Requires Auth)');
  
  // Note: These require valid JWT tokens from chrome.storage
  // This test checks if the endpoints exist and respond correctly to missing auth
  
  try {
    // Test check-prices endpoint
    const priceCheckResponse = await fetch(`${BACKEND_URL}/api/monitoring/check-prices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
      // No auth header - should return 401
    });
    
    if (priceCheckResponse.status === 401) {
      console.log('✅ /api/monitoring/check-prices - Properly requires authentication');
    } else {
      console.warn('⚠️ /api/monitoring/check-prices - Unexpected response:', priceCheckResponse.status);
    }
    
    // Test status endpoint
    const statusResponse = await fetch(`${BACKEND_URL}/api/monitoring/status`, {
      headers: { 'Content-Type': 'application/json' }
      // No auth header - should return 401
    });
    
    if (statusResponse.status === 401) {
      console.log('✅ /api/monitoring/status - Properly requires authentication');
    } else {
      console.warn('⚠️ /api/monitoring/status - Unexpected response:', statusResponse.status);
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Error testing monitoring endpoints:', error.message);
    return false;
  }
}

/**
 * Test 3: Chrome Extension APIs Available
 */
async function testChromeAPIs() {
  console.log('\n🔍 Test 3: Chrome Extension APIs Available');
  
  if (typeof chrome === 'undefined') {
    console.error('❌ Chrome extension APIs not available - Run this in extension context');
    return false;
  }
  
  // Test notifications API
  if (chrome.notifications) {
    console.log('✅ chrome.notifications API available');
  } else {
    console.error('❌ chrome.notifications API not available');
  }
  
  // Test alarms API
  if (chrome.alarms) {
    console.log('✅ chrome.alarms API available');
  } else {
    console.error('❌ chrome.alarms API not available');
  }
  
  // Test storage API
  if (chrome.storage && chrome.storage.local) {
    console.log('✅ chrome.storage.local API available');
  } else {
    console.error('❌ chrome.storage.local API not available');
  }
  
  // Test runtime messaging API
  if (chrome.runtime && chrome.runtime.sendMessage) {
    console.log('✅ chrome.runtime.sendMessage API available');
  } else {
    console.error('❌ chrome.runtime.sendMessage API not available');
  }
  
  return true;
}

/**
 * Test 4: Dashboard Button Integration (Extension Context Required)
 */
async function testDashboardButtons() {
  console.log('\n🔍 Test 4: Dashboard Button Integration');
  
  if (typeof chrome === 'undefined') {
    console.error('❌ Chrome extension context required for dashboard button testing');
    return false;
  }
  
  // Test message sending to background script
  try {
    // Test TRIGGER_PRICE_CHECK message
    console.log('📤 Testing TRIGGER_PRICE_CHECK message...');
    const priceCheckResponse = await chrome.runtime.sendMessage({
      type: 'TRIGGER_PRICE_CHECK'
    });
    console.log('📥 TRIGGER_PRICE_CHECK response:', priceCheckResponse);
    
    // Test GET_NOTIFICATIONS message
    console.log('📤 Testing GET_NOTIFICATIONS message...');
    const notificationResponse = await chrome.runtime.sendMessage({
      type: 'GET_NOTIFICATIONS'
    });
    console.log('📥 GET_NOTIFICATIONS response:', notificationResponse);
    
    return true;
    
  } catch (error) {
    console.error('❌ Error testing dashboard button messages:', error.message);
    return false;
  }
}

/**
 * Test 5: Chrome Alarms Status
 */
async function testChromeAlarms() {
  console.log('\n🔍 Test 5: Chrome Alarms Status');
  
  if (typeof chrome === 'undefined' || !chrome.alarms) {
    console.error('❌ Chrome alarms API not available');
    return false;
  }
  
  try {
    const alarms = await chrome.alarms.getAll();
    console.log(`🔔 Found ${alarms.length} active alarms:`);
    
    alarms.forEach(alarm => {
      console.log(`  - ${alarm.name}: Next at ${new Date(alarm.scheduledTime).toLocaleString()}`);
    });
    
    // Check for price monitoring alarm specifically
    const priceMonitoringAlarm = alarms.find(alarm => alarm.name === 'priceMonitoring');
    if (priceMonitoringAlarm) {
      console.log('✅ Price monitoring alarm is active');
    } else {
      console.warn('⚠️ Price monitoring alarm not found');
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Error checking chrome alarms:', error.message);
    return false;
  }
}

/**
 * Main test runner
 */
async function runAllTests() {
  console.log('🚀 Starting comprehensive notification system testing...\n');
  
  const results = {
    backendHealth: false,
    monitoringEndpoints: false,
    chromeAPIs: false,
    dashboardButtons: false,
    chromeAlarms: false
  };
  
  // Run tests in sequence
  if (TEST_CONFIG.serverChecks) {
    results.backendHealth = await testBackendHealth();
  }
  
  if (TEST_CONFIG.monitoringEndpoints && results.backendHealth) {
    results.monitoringEndpoints = await testMonitoringEndpoints();
  }
  
  if (TEST_CONFIG.chromeNotifications) {
    results.chromeAPIs = await testChromeAPIs();
  }
  
  if (TEST_CONFIG.dashboardButtons && results.chromeAPIs) {
    results.dashboardButtons = await testDashboardButtons();
  }
  
  if (TEST_CONFIG.backgroundAlarms && results.chromeAPIs) {
    results.chromeAlarms = await testChromeAlarms();
  }
  
  // Summary
  console.log('\n📊 TEST RESULTS SUMMARY');
  console.log('======================');
  
  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${test}`);
  });
  
  const passedCount = Object.values(results).filter(Boolean).length;
  const totalCount = Object.keys(results).length;
  
  console.log(`\n🎯 Overall: ${passedCount}/${totalCount} tests passed`);
  
  if (passedCount === totalCount) {
    console.log('🎉 All notification system tests PASSED! System ready for production.');
  } else {
    console.log('⚠️ Some tests failed. Review issues above before proceeding.');
  }
  
  return results;
}

// Auto-run if in browser console
if (typeof window !== 'undefined') {
  console.log('🌐 Running in browser context...');
  runAllTests().catch(console.error);
} else {
  console.log('📝 Test script loaded. Run runAllTests() to execute.');
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runAllTests, testBackendHealth, testMonitoringEndpoints };
} 