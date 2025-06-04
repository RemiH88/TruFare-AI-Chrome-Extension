// Debug script to test quantity detection on SeatGeek checkout pages
// Run this in browser console on the SeatGeek checkout page

console.log('🔍 Debugging Quantity Detection on SeatGeek Page');

const bodyText = document.body.textContent || '';
console.log('📄 Full page text length:', bodyText.length);

// Test the exact patterns we're looking for
const quantityPatterns = [
  { name: '"x N" pattern', regex: /x\s*(\d+)/gi },
  { name: '"N x" pattern', regex: /(\d+)\s*x/gi },
  { name: '"N tickets" pattern', regex: /(\d+)\s*tickets?/gi },
  { name: '"quantity: N" pattern', regex: /quantity[^\d]*(\d+)/gi }
];

console.log('\n🎯 Testing Quantity Patterns:');
quantityPatterns.forEach(pattern => {
  const matches = [...bodyText.matchAll(pattern.regex)];
  console.log(`${pattern.name}:`, matches.length > 0 ? matches : 'No matches');
});

// Look for the specific text around pricing
console.log('\n💰 Looking for Pricing Text Patterns:');
const pricingPatterns = [
  'Tickets',
  'Fees', 
  'Total',
  '$270',
  '$46.67',
  '$633'
];

pricingPatterns.forEach(pattern => {
  const index = bodyText.toLowerCase().indexOf(pattern.toLowerCase());
  if (index !== -1) {
    const start = Math.max(0, index - 50);
    const end = Math.min(bodyText.length, index + 100);
    const context = bodyText.substring(start, end);
    console.log(`"${pattern}" context:`, context);
  } else {
    console.log(`"${pattern}":`, 'Not found');
  }
});

// Look for any "x 2" patterns specifically
console.log('\n🔢 Searching for "x 2" specifically:');
const x2Matches = bodyText.match(/x\s*2/gi);
const twoXMatches = bodyText.match(/2\s*x/gi);
console.log('x 2 matches:', x2Matches);
console.log('2 x matches:', twoXMatches);

// Show a sample of text around where we expect quantity info
console.log('\n📝 Sample text sections:');
const textSample = bodyText.substring(0, 1000);
console.log('First 1000 characters:', textSample); 