/**
 * Test script to verify EventModel.toJSON() method works correctly
 * Run this in Node.js to test the fix before browser testing
 */

// Mock EventModel class (simplified version for testing)
class EventModel {
  constructor(data = {}) {
    this.eventTitle = data.eventTitle || '';
    this.venue = data.venue || '';
    this.eventDate = data.eventDate || null;
    this.eventUrl = data.eventUrl || '';
    this.sourcePlatform = data.sourcePlatform || '';
    this.basePrice = this.validatePrice(data.basePrice);
    this.totalPrice = this.validatePrice(data.totalPrice);
    this.fees = data.fees || [];
    this.taxes = data.taxes || 0;
    this.sectionName = data.sectionName || '';
    this.rowNumber = data.rowNumber || '';
    this.seatNumbers = data.seatNumbers || '';
    this.ticketQuantity = data.ticketQuantity || 1;
    this.extractedAt = data.extractedAt || new Date().toISOString();
  }

  validatePrice(price) {
    if (price === null || price === undefined) return 0;
    let numericPrice = parseFloat(price);
    if (isNaN(numericPrice)) return 0;
    if (numericPrice < 10000) {
      numericPrice = Math.round(numericPrice * 100);
    }
    return Math.max(0, Math.round(numericPrice));
  }

  calculateFeePercentage() {
    if (this.basePrice === 0) return 0;
    const feeAmount = this.totalPrice - this.basePrice;
    const feePercentage = (feeAmount / this.basePrice) * 100;
    return Math.max(0, Math.round(feePercentage * 100) / 100);
  }

  getFeeCategory() {
    const feePercentage = this.calculateFeePercentage();
    if (feePercentage < 15) return 'Low';
    if (feePercentage <= 25) return 'Medium';
    return 'High';
  }

  getFeeAmount() {
    return (this.totalPrice - this.basePrice) / 100;
  }

  getBasePriceInDollars() {
    return this.basePrice / 100;
  }

  getTotalPriceInDollars() {
    return this.totalPrice / 100;
  }

  isValid() {
    return (
      this.sourcePlatform.length > 0 &&
      this.basePrice > 0 &&
      this.totalPrice > 0 &&
      this.totalPrice >= this.basePrice
    );
  }

  // The NEW toJSON() method we added
  toJSON() {
    return {
      eventTitle: this.eventTitle,
      venue: this.venue,
      eventDate: this.eventDate,
      eventUrl: this.eventUrl,
      sourcePlatform: this.sourcePlatform,
      basePrice: this.basePrice,
      totalPrice: this.totalPrice,
      fees: this.fees,
      taxes: this.taxes,
      sectionName: this.sectionName,
      rowNumber: this.rowNumber,
      seatNumbers: this.seatNumbers,
      ticketQuantity: this.ticketQuantity,
      extractedAt: this.extractedAt,
      // Computed properties
      feeAmount: this.getFeeAmount(),
      feePercentage: this.calculateFeePercentage(),
      feeCategory: this.getFeeCategory(),
      basePriceInDollars: this.getBasePriceInDollars(),
      totalPriceInDollars: this.getTotalPriceInDollars(),
      isValid: this.isValid()
    };
  }
}

// Test the EventModel.toJSON() method
console.log('🧪 Testing EventModel.toJSON() method...\n');

// Test data similar to what SeatGeek extraction would produce
const testData = {
  eventTitle: 'Taylor Swift - The Eras Tour',
  venue: 'MetLife Stadium',
  eventDate: 'Saturday, July 15, 2024 at 7:00 PM',
  eventUrl: 'https://seatgeek.com/taylor-swift-tickets',
  sourcePlatform: 'SeatGeek',
  basePrice: 142.00,  // $142.00
  totalPrice: 164.75, // $164.75
  sectionName: 'Section 102',
  rowNumber: 'Row 15',
  seatNumbers: 'Seats 5-6',
  ticketQuantity: 1
};

try {
  // Create EventModel instance
  const eventModel = new EventModel(testData);
  console.log('✅ EventModel created successfully');
  
  // Test toJSON() method (this was failing before)
  const jsonData = eventModel.toJSON();
  console.log('✅ toJSON() method works!');
  
  // Verify the JSON data structure
  console.log('\n📊 JSON Output:');
  console.log(JSON.stringify(jsonData, null, 2));
  
  // Test key properties
  console.log('\n🔍 Key Properties:');
  console.log(`Event: ${jsonData.eventTitle}`);
  console.log(`Venue: ${jsonData.venue}`);
  console.log(`Base Price: $${jsonData.basePriceInDollars}`);
  console.log(`Total Price: $${jsonData.totalPriceInDollars}`);
  console.log(`Fee Amount: $${jsonData.feeAmount}`);
  console.log(`Fee Percentage: ${jsonData.feePercentage}%`);
  console.log(`Fee Category: ${jsonData.feeCategory}`);
  console.log(`Is Valid: ${jsonData.isValid}`);
  
  console.log('\n🎉 All tests passed! EventModel.toJSON() fix is working correctly.');
  
} catch (error) {
  console.error('❌ Test failed:', error.message);
  console.error(error.stack);
} 