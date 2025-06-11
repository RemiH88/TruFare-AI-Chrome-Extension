/**
 * Test script for Ticketmaster extraction fixes
 * 
 * This script helps validate the enhanced SimpleDOMStrategy improvements
 * for Ticketmaster checkout pages, focusing on:
 * 1. Enhanced price pattern matching
 * 2. Improved venue extraction  
 * 3. Better validation to prevent backend errors
 * 
 * Usage: Run in browser console on Ticketmaster checkout pages
 */

// Test data representing different Ticketmaster scenarios
const testScenarios = {
  beyonce: {
    description: "Beyoncé event (previously failing)",
    mockPageText: `
      Order Total: $566.52
      Standard Admission (2): $441.00
      Service Fee: $88.50
      Sales Tax: $37.02
      Hard Rock Live Rockford, Rockford, IL
      Beyoncé Renaissance World Tour
    `,
    expectedResults: {
      totalPrice: 566.52,
      basePrice: 441.00,
      serviceFee: 88.50,
      tax: 37.02,
      venue: "Hard Rock Live Rockford, Rockford, IL",
      title: "Beyoncé Renaissance World Tour"
    }
  },
  
  commodores: {
    description: "The Commodores (previously failing)",
    mockPageText: `
      TOTAL $245.00
      Tickets (2): $190.00
      Order Processing Fee: $35.00
      Tax: $20.00
      Event Location: Hard Rock Live Rockford
      The Commodores & The Spinners
    `,
    expectedResults: {
      totalPrice: 245.00,
      basePrice: 190.00,
      serviceFee: 35.00,
      tax: 20.00,
      venue: "Hard Rock Live Rockford",
      title: "The Commodores & The Spinners"
    }
  },
  
  georgeLopez: {
    description: "George Lopez (previously working)",
    mockPageText: `
      Your Total $89.50
      2 tickets: $65.00
      Service Charge: $18.00
      Sales Tax: $6.50
      At San Diego Civic Theatre
      George Lopez Comedy Show
    `,
    expectedResults: {
      totalPrice: 89.50,
      basePrice: 65.00,
      serviceFee: 18.00,
      tax: 6.50,
      venue: "San Diego Civic Theatre",
      title: "George Lopez Comedy Show"
    }
  }
};

// Mock SimpleDOMStrategy for testing
class TestSimpleDOMStrategy {
  constructor() {
    this.logs = [];
  }
  
  log(...args) {
    console.log('[TestSimpleDOMStrategy]', ...args);
    this.logs.push(args.join(' '));
  }
  
  logError(message, error) {
    console.error('[TestSimpleDOMStrategy]', message, error);
    this.logs.push(`ERROR: ${message}`);
  }
  
  // Copy the enhanced pricing extraction logic
  extractPricingFromText(data, pageText) {
    this.log('Extracting pricing from text');

    // Enhanced Pattern 1: Look for TOTAL with price (including tax info)
    const totalPatterns = [
      /TOTAL[^$]*\$?([\d,]+\.?\d*)/i,
      /Total[^$]*\$?([\d,]+\.?\d*)/i,
      /total[^$]*\$?([\d,]+\.?\d*)/i,
      // Ticketmaster specific - "Order Total: $566.52"
      /Order\s+Total[^$]*\$?([\d,]+\.?\d*)/i,
      // Pattern for "Your Total $566.52"
      /Your\s+Total[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of totalPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.totalPrice = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found total price:', data.totalPrice, 'from pattern:', pattern.source);
        break;
      }
    }

    // Enhanced Pattern 2: Look for ticket base price - Ticketmaster specific patterns
    const ticketPatterns = [
      // NEW: Handle multiple quantity scenarios better
      // Pattern: "2 tickets: $441.00" or "Tickets (2): $441.00"  
      /(?:(\d+)\s+)?(?:tickets?|Tickets?)[^$]*\$?([\d,]+\.?\d*)/i,
      // Pattern: "Verified Resale Tickets: $65.00 x 2" → $130.00
      /(?:Verified\s+Resale\s+Tickets?|Tickets?)[:\s]*\$?([\d,]+\.?\d*)\s*x\s*(\d+)[^\$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Pattern for "Standard Admission (2): $441.00"
      /(?:Standard\s+Admission|Admission|General\s+Admission)(?:\s*\((\d+)\))?[^$]*\$?([\d,]+\.?\d*)/i,
      // Alternative: "$65.00 x 2" → capture total amount ($130.00)
      /\$?([\d,]+\.?\d*)\s*x\s*(\d+)[^\$]*\$?([\d,]+\.?\d*)/i,
      // Direct ticket price in right column - look for large amounts first
      /Tickets[^$]*\$?(1[\d,]{2,}\.?\d*)/i, // $100+ amounts for tickets
      // Ticketmaster format: "Main Concourse Standing Room Only" followed by price
      /(?:Main\s+Concourse|Standing\s+Room)[^$]*\$?([\d,]+\.?\d*)/i,
      // Generic ticket price patterns - but avoid small amounts (likely taxes/fees)
      /(?:Ticket|Entry)[^$]*\$?([\d,]{2,}\.?\d*)/i,
      // NEW: Look for patterns like "Seats: $441.00" or "Seating: $441.00"
      /(?:Seats?|Seating)[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of ticketPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        let price;
        let quantity = 1;
        
        // Check for quantity in different capture groups
        if (match[1] && !isNaN(match[1])) {
          // First capture group is quantity (e.g., "2 tickets: $441.00")
          quantity = parseInt(match[1]);
          price = parseFloat(match[2].replace(/,/g, ''));
        } else if (match[3] && !isNaN(match[3]) && match[4]) {
          // Pattern with multiplication (e.g., "$65.00 x 2 → $130.00")
          quantity = parseInt(match[3]);
          price = parseFloat(match[4].replace(/,/g, '')); // Use the total amount
        } else if (match[2] && !isNaN(match[2])) {
          // Simple price pattern
          price = parseFloat(match[2].replace(/,/g, ''));
          // Check if quantity was in parentheses like "Admission (2): $441.00"
          if (match[1] && !isNaN(match[1])) {
            quantity = parseInt(match[1]);
          }
        } else {
          // Fallback to first numeric match
          price = parseFloat(match[1].replace(/,/g, ''));
        }
        
        this.log('Price extraction details:', { 
          pattern: pattern.source, 
          rawPrice: price, 
          quantity: quantity, 
          match: match 
        });
        
        // Only accept reasonable ticket prices (> $10 and < total if we have it)
        if (!data.basePrice && price > 10 && (!data.totalPrice || price <= data.totalPrice)) {
          data.basePrice = price;
          // Store quantity for potential use in fee calculations
          data.ticketQuantity = quantity;
          this.log('Found base price:', data.basePrice, 'with quantity:', quantity);
          break;
        }
      }
    }

    // Enhanced Pattern 3: Look for service fees - more comprehensive
    const feePatterns = [
      /Service\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
      /Fees?[^$]*\$?([\d,]+\.?\d*)/i,
      /Processing[^$]*\$?([\d,]+\.?\d*)/i,
      /Convenience[^$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Ticketmaster specific fee patterns
      /Order\s+Processing\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
      /Service\s+Charge[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of feePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.serviceFee = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found service fee:', data.serviceFee);
        break;
      }
    }

    // Pattern 4: Look for tax separately
    const taxPatterns = [
      /Tax[^$]*\$?([\d,]+\.?\d*)/i,
      /tax[^$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Sales tax patterns
      /Sales\s+Tax[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of taxPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.tax = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found tax:', data.tax);
        break;
      }
    }
  }
  
  // Test validation logic
  validateExtraction(data) {
    const validationErrors = [];
    
    if (!data.basePrice || data.basePrice <= 0) {
      validationErrors.push('Base price must be positive');
    }
    
    if (!data.totalPrice || data.totalPrice <= 0) {
      validationErrors.push('Total price must be positive');
    }
    
    if (data.totalPrice < data.basePrice) {
      validationErrors.push(`Total price ($${data.totalPrice}) cannot be less than base price ($${data.basePrice})`);
    }
    
    if (typeof data.basePrice !== 'number' || typeof data.totalPrice !== 'number') {
      validationErrors.push('Prices must be numbers');
    }
    
    // Check for reasonable price ranges (tickets usually $5-$5000)
    if (data.basePrice < 5 || data.basePrice > 5000) {
      validationErrors.push(`Base price ($${data.basePrice}) seems unreasonable`);
    }
    
    if (data.totalPrice < 5 || data.totalPrice > 10000) {
      validationErrors.push(`Total price ($${data.totalPrice}) seems unreasonable`);
    }
    
    return validationErrors;
  }
}

// Test runner function
function runTicketmasterTests() {
  console.log('🧪 RUNNING TICKETMASTER EXTRACTION TESTS');
  console.log('========================================');
  
  const results = {};
  
  Object.keys(testScenarios).forEach(scenarioName => {
    const scenario = testScenarios[scenarioName];
    console.log(`\n🎯 Testing: ${scenario.description}`);
    console.log('-'.repeat(50));
    
    const strategy = new TestSimpleDOMStrategy();
    const data = {};
    
    // Run extraction
    strategy.extractPricingFromText(data, scenario.mockPageText);
    
    // Validate results
    const validationErrors = strategy.validateExtraction(data);
    
    // Compare with expected results
    const testResults = {
      scenario: scenarioName,
      description: scenario.description,
      extracted: data,
      expected: scenario.expectedResults,
      validationErrors: validationErrors,
      passed: validationErrors.length === 0
    };
    
    // Check individual field accuracy
    const accuracy = {};
    Object.keys(scenario.expectedResults).forEach(field => {
      if (field === 'totalPrice' || field === 'basePrice' || field === 'serviceFee' || field === 'tax') {
        accuracy[field] = Math.abs(data[field] - scenario.expectedResults[field]) < 0.01;
      } else {
        accuracy[field] = data[field] === scenario.expectedResults[field];
      }
    });
    
    testResults.accuracy = accuracy;
    testResults.overallAccuracy = Object.values(accuracy).every(result => result === true);
    
    // Log results
    console.log('📊 Results:');
    console.log('  Extracted Data:', data);
    console.log('  Expected Data:', scenario.expectedResults);
    console.log('  Validation Errors:', validationErrors);
    console.log('  Field Accuracy:', accuracy);
    console.log('  ✅ Overall Success:', testResults.passed && testResults.overallAccuracy);
    
    results[scenarioName] = testResults;
  });
  
  // Summary
  console.log('\n📋 TEST SUMMARY');
  console.log('================');
  const passedTests = Object.values(results).filter(r => r.passed && r.overallAccuracy).length;
  const totalTests = Object.keys(results).length;
  
  console.log(`✅ Tests Passed: ${passedTests}/${totalTests}`);
  console.log(`📈 Success Rate: ${((passedTests/totalTests) * 100).toFixed(1)}%`);
  
  if (passedTests === totalTests) {
    console.log('🎉 ALL TESTS PASSED! Ticketmaster fixes are working correctly.');
  } else {
    console.log('⚠️ Some tests failed. Review the extraction patterns.');
  }
  
  return results;
}

// Export for manual testing
if (typeof window !== 'undefined') {
  window.runTicketmasterTests = runTicketmasterTests;
  window.testScenarios = testScenarios;
  window.TestSimpleDOMStrategy = TestSimpleDOMStrategy;
  
  console.log('🔧 Ticketmaster test utilities loaded!');
  console.log('Run: runTicketmasterTests() to test the fixes');
}

// Auto-run if in Node.js environment
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { runTicketmasterTests, testScenarios, TestSimpleDOMStrategy };
  runTicketmasterTests();
} 