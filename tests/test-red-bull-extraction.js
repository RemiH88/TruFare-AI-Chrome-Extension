/**
 * Test script for Red Bull Dance Your Style World Ticketmaster extraction
 * 
 * This tests the specific case that was failing:
 * - Event: Red Bull Dance Your Style World
 * - Total: $68.00
 * - Standard Admission: $25.00 x 2 = $50.00  
 * - Service Fee: $18.00
 */

// Test data for the Red Bull event
const redBullTestData = {
  description: "Red Bull Dance Your Style World (Real User Test Case)",
  mockPageText: `
    CHECKOUT
    
    TOTAL                                    $68.00
    
    Tickets
    Standard Admission: $25.00 x 2          $50.00
    
    Fees  
    Service Fee                             $18.00
    
    Cancel Order
    
    *All Sales Final - No Refunds
  `,
  mockUrl: "https://checkout.ticketmaster.com/015895bbfa0c4862a461207be2096fc0?ccp_src=2&ccp_channel=0&edp=https%3A%2F%2Fwww.ticketmaster.com%2Fred-bull-dance-your-style-world-inglewood-california-10-11-2025%2Fevent%2F09006255E1F35183",
  expectedResults: {
    totalPrice: 68.00,
    basePrice: 50.00,  // Should be $25 x 2 = $50
    serviceFee: 18.00,
    title: "Red Bull Dance Your Style World",
    venue: "Inglewood, California", // From URL parsing
    ticketQuantity: 2
  }
};

// Mock SimpleDOMStrategy with enhanced extraction
class TestRedBullStrategy {
  constructor() {
    this.logs = [];
  }
  
  log(...args) {
    console.log('[TestRedBullStrategy]', ...args);
    this.logs.push(args.join(' '));
  }
  
  // Test the enhanced title extraction from EDP URL
  extractEventTitle(data, pageText) {
    // Simulate the Red Bull event URL
    const mockUrl = redBullTestData.mockUrl;
    const edpMatch = mockUrl.match(/edp=([^&]+)/);
    
    if (edpMatch) {
      try {
        const decodedEdp = decodeURIComponent(edpMatch[1]);
        this.log('Decoded EDP URL for title extraction:', decodedEdp);
        
        // Test our new pattern for "red-bull-dance-your-style-world-inglewood-california-10-11-2025"
        const fullEventMatch = decodedEdp.match(/\/([^\/]+)-[a-z-]+-[a-z-]+-\d{2}-\d{2}-\d{4}/i);
        if (fullEventMatch) {
          let fullEventName = fullEventMatch[1];
          // Handle compound event names like "red-bull-dance-your-style-world"
          fullEventName = fullEventName.replace(/-/g, ' ')
                                     .replace(/\b\w/g, l => l.toUpperCase())
                                     .replace(/\s+/g, ' ')
                                     .trim();
          
          if (fullEventName.length > 5) {
            data.title = fullEventName;
            this.log('Extracted full event title from EDP URL:', data.title);
            return;
          }
        }
      } catch (error) {
        this.log('Failed to decode EDP parameter:', error.message);
      }
    }
    
    data.title = 'Unknown Event';
  }
  
  // Test the enhanced pricing extraction
  extractPricingFromText(data, pageText) {
    this.log('Testing enhanced pricing extraction');

    // Test TOTAL extraction
    const totalPatterns = [
      /TOTAL[^$]*\$?([\d,]+\.?\d*)/i,
      /Total[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of totalPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.totalPrice = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found total price:', data.totalPrice, 'from pattern:', pattern.source);
        break;
      }
    }

    // Test enhanced base price extraction - prioritize "x 2" patterns
    const ticketPatterns = [
      // NEW: Pattern for "Standard Admission: $25.00 x 2" (unit price * quantity)
      /(?:Standard\s+Admission|Admission|General\s+Admission)[^$]*\$?([\d,]+\.?\d*)\s*x\s*(\d+)/i,
      // Pattern: "2 tickets: $441.00" or "Tickets (2): $441.00"  
      /(?:(\d+)\s+)?(?:tickets?|Tickets?)[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of ticketPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        let price;
        let quantity = 1;
        
        // Handle unit price x quantity correctly
        if (match[0].includes(' x ') && match[1] && match[2]) {
          // Pattern like "Standard Admission: $25.00 x 2" - match[1] is UNIT price, match[2] is quantity
          const unitPrice = parseFloat(match[1].replace(/,/g, ''));
          quantity = parseInt(match[2]);
          price = unitPrice * quantity; // Calculate total for base price
          
          this.log('Found unit price with quantity:', { 
            unitPrice: unitPrice, 
            quantity: quantity, 
            calculatedTotal: price,
            pattern: pattern.source
          });
        } else {
          // Standard handling for other patterns
          price = parseFloat((match[2] || match[1]).replace(/,/g, ''));
        }
        
        // Accept if it's reasonable and not equal to total price (avoid double-counting)
        if (!data.basePrice && price > 10 && 
            (!data.totalPrice || price <= data.totalPrice) && 
            price !== data.totalPrice) {
          data.basePrice = price;
          data.ticketQuantity = quantity;
          this.log('Found base price:', data.basePrice, 'with quantity:', quantity);
          break;
        }
      }
    }

    // Test service fee extraction
    const feePatterns = [
      /Service\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
      /Fees?[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of feePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.serviceFee = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found service fee:', data.serviceFee);
        break;
      }
    }
  }
  
  // Test validation
  validateExtraction(data) {
    const errors = [];
    
    if (!data.basePrice || data.basePrice <= 0) {
      errors.push('Base price must be positive');
    }
    
    if (!data.totalPrice || data.totalPrice <= 0) {
      errors.push('Total price must be positive');
    }
    
    if (data.totalPrice < data.basePrice) {
      errors.push(`Total price ($${data.totalPrice}) cannot be less than base price ($${data.basePrice})`);
    }
    
    return errors;
  }
}

// Test runner
function runRedBullTest() {
  console.log('🎯 TESTING RED BULL DANCE YOUR STYLE WORLD EXTRACTION');
  console.log('====================================================');
  
  const strategy = new TestRedBullStrategy();
  const data = {};
  
  // Run title extraction
  strategy.extractEventTitle(data, redBullTestData.mockPageText);
  
  // Run pricing extraction  
  strategy.extractPricingFromText(data, redBullTestData.mockPageText);
  
  // Validate
  const validationErrors = strategy.validateExtraction(data);
  
  // Results
  console.log('\n📊 EXTRACTION RESULTS:');
  console.log('======================');
  console.log('✅ Extracted Data:', data);
  console.log('🎯 Expected Data:', redBullTestData.expectedResults);
  
  // Check accuracy
  const accuracy = {
    title: data.title === redBullTestData.expectedResults.title,
    totalPrice: Math.abs(data.totalPrice - redBullTestData.expectedResults.totalPrice) < 0.01,
    basePrice: Math.abs(data.basePrice - redBullTestData.expectedResults.basePrice) < 0.01,
    serviceFee: Math.abs(data.serviceFee - redBullTestData.expectedResults.serviceFee) < 0.01,
    ticketQuantity: data.ticketQuantity === redBullTestData.expectedResults.ticketQuantity
  };
  
  const passedFields = Object.values(accuracy).filter(Boolean).length;
  const totalFields = Object.keys(accuracy).length;
  
  console.log('\n🔍 ACCURACY CHECK:');
  console.log('==================');
  Object.keys(accuracy).forEach(field => {
    const status = accuracy[field] ? '✅' : '❌';
    console.log(`${status} ${field}: ${accuracy[field] ? 'PASS' : 'FAIL'}`);
  });
  
  console.log('\n📈 SUMMARY:');
  console.log('===========');
  console.log(`✅ Fields Correct: ${passedFields}/${totalFields}`);
  console.log(`📊 Accuracy Rate: ${((passedFields/totalFields) * 100).toFixed(1)}%`);
  console.log(`⚠️ Validation Errors: ${validationErrors.length}`);
  
  if (validationErrors.length > 0) {
    console.log('❌ Validation Issues:', validationErrors);
  }
  
  const overallSuccess = passedFields === totalFields && validationErrors.length === 0;
  console.log(`🎉 Overall Result: ${overallSuccess ? 'SUCCESS' : 'NEEDS FIXES'}`);
  
  return { data, accuracy, validationErrors, overallSuccess };
}

// Export for browser testing
if (typeof window !== 'undefined') {
  window.runRedBullTest = runRedBullTest;
  window.redBullTestData = redBullTestData;
  console.log('🔧 Red Bull test utilities loaded!');
  console.log('Run: runRedBullTest() to test the Red Bull extraction fixes');
}

// Auto-run if in Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runRedBullTest, redBullTestData };
  runRedBullTest();
} 