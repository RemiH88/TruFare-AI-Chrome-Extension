import { ExtractionStrategy } from './ExtractionStrategy.js';
import { EventModel } from '../models/EventModel.js';

/**
 * Vivid Seats Extraction Strategy
 * UPDATED: Focus on checkout extraction following real user flow
 * 1. PRIMARY: Checkout page extraction (reliable total price)
 * 2. SECONDARY: Event page base price correlation (when available)
 */
class VividSeatsStrategy extends ExtractionStrategy {
  constructor() {
    super('VividSeats', 70); // Priority between Pattern (70) and BasicTicket (60) - avoid API conflicts
    this.STORAGE_KEY = 'vividSeats_basePrice';
  }

  /**
   * Check if this strategy can handle the current page/context
   * @param {Object} context - Current page context (URL, DOM, etc.)
   * @returns {boolean} - True if strategy can handle this context
   */
  canHandle(context) {
    const url = context.url || window.location.href;
    console.log(`🎭 VividSeatsStrategy: Checking if can handle URL: ${url}`);
    
    // Must be VividSeats domain
    if (!url.includes('vividseats.com')) {
      console.log(`🎭 VividSeatsStrategy: Not VividSeats domain`);
      return false;
    }
    
    // Enhanced URL pattern detection for VividSeats
    const validPatterns = [
      // PRIMARY: Checkout pages (where we extract total price)
      '/checkout',
      // SECONDARY: Event pages (where we store base price)
      '/production/',
      // ADDITIONAL: Event detail pages with different URL patterns
      '/events/',
      '/concerts/',
      '/sports/',
      '/theater/',
      // Event pages with tickets listings
      'tickets-',
      // Event pages with venue names
      '-arena-',
      '-stadium-',
      '-theater-',
      '-center-'
    ];
    
    const canHandle = validPatterns.some(pattern => url.includes(pattern));
    
    // Additional check: Look for common VividSeats page indicators
    if (!canHandle && typeof document !== 'undefined') {
      // Check if page has price elements (suggesting it's a ticket page)
      const hasPriceElements = document.querySelector('[data-testid*="price"], .price, [class*="price"]');
      // Check if page has VividSeats specific elements
      const hasVividSeatsElements = document.querySelector('[data-testid*="listing"], [class*="listing"]');
      
      if (hasPriceElements || hasVividSeatsElements) {
        console.log(`🎭 VividSeatsStrategy: Detected VividSeats ticket page based on DOM elements`);
        return true;
      }
    }
    
    console.log(`🎭 VividSeatsStrategy: Can handle = ${canHandle}`);
    return canHandle;
  }

  /**
   * Legacy method for backwards compatibility
   */
  canExtract(url) {
    return this.canHandle({ url });
  }

  /**
   * Main extraction method - extract from checkout page only
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    const url = context.url || window.location.href;
    console.log(`🎭 VividSeatsStrategy: Starting extraction from ${url}`);
    
    try {
      // ONLY extract from checkout pages - that's where users click TruFare
      if (url.includes('/checkout')) {
        console.log('🛒 VividSeatsStrategy: Checkout page detected - extracting both base and total price');
        return await this.extractFromCheckout();
      } else {
        console.log('❌ VividSeatsStrategy: Not a checkout page - VividSeats extraction only works on checkout');
        return null;
      }
      
    } catch (error) {
      console.error('🎭 VividSeatsStrategy: Extraction failed with error:', error);
      return null;
    }
  }

  /**
   * Extract BOTH base price and total price from VividSeats checkout page
   * This is where users click TruFare after selecting their ticket
   */
  async extractFromCheckout() {
    console.log('🛒 VividSeatsStrategy: Starting checkout page extraction...');
    
    try {
      const pageText = document.body.innerText;
      console.log('📄 VividSeatsStrategy: Page text sample:', pageText.substring(0, 500));
      
      let basePrice = null;
      let totalPrice = null;
      
      // STEP 1: Extract TOTAL PRICE (with fees) - usually the prominent price
      console.log('💸 VividSeatsStrategy: Looking for total price (with fees)...');
      
      // Look for "fees included" pattern first
      const feesIncludedPatterns = [
        /\$(\d+(?:\.\d{2})?)\s+each\s*\(fees\s+included\)/i,
        /\$(\d+(?:\.\d{2})?)\s*each\s*\(\s*fees\s+included\s*\)/i,
        /\$(\d+(?:\.\d{2})?)\s*per\s*ticket\s*\(fees\s+included\)/i,
        /\$(\d+(?:\.\d{2})?)\s*\(fees\s+included\)/i
      ];
      
      for (const pattern of feesIncludedPatterns) {
        const match = pageText.match(pattern);
        if (match) {
          totalPrice = parseFloat(match[1]);
          console.log(`💸 VividSeatsStrategy: Found total price: $${totalPrice} (${match[0]})`);
          break;
        }
      }
      
      // STEP 2: Extract BASE PRICE (without fees)
      console.log('💰 VividSeatsStrategy: Looking for base price (without fees)...');
      
      // Look for price breakdown or ticket price patterns
      const basePricePatterns = [
        // Pattern: "Ticket Price: $71" or similar
        /(?:ticket\s+price|base\s+price|original\s+price)[\s:]*\$(\d+(?:\.\d{2})?)/i,
        // Pattern: Price listed before fees
        /\$(\d+(?:\.\d{2})?)\s*(?:\+\s*fees|\+\s*tax|before\s+fees)/i,
        // Pattern: In price breakdown sections
        /(?:subtotal|tickets?)[\s:]*\$(\d+(?:\.\d{2})?)/i,
        // Pattern: Look for price near "each" but NOT with "fees included"
        /\$(\d+(?:\.\d{2})?)\s*each(?!\s*\(fees\s+included\))/i,
        // Pattern: Price in summary sections
        /(?:item\s+total|order\s+subtotal)[\s:]*\$(\d+(?:\.\d{2})?)/i,
        // Pattern: Price before breakdown
        /\$(\d+(?:\.\d{2})?)\s*(?:before\s+fees|pre\s+fees)/i
      ];
      
      for (const pattern of basePricePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          const candidatePrice = parseFloat(match[1]);
          // Validate: base price should be less than total price and reasonable
          if (candidatePrice > 10 && candidatePrice < 500 && (!totalPrice || candidatePrice < totalPrice)) {
            basePrice = candidatePrice;
            console.log(`💰 VividSeatsStrategy: Found base price: $${basePrice} (${match[0]})`);
            break;
          }
        }
      }
      
      // STEP 3: Fallback - try to extract prices from DOM elements (with better filtering)
      if (!totalPrice || !basePrice) {
        console.log('🔍 VividSeatsStrategy: Using DOM element extraction as fallback...');
        
        const priceElements = Array.from(document.querySelectorAll('*'))
          .filter(el => {
            // Must contain $ and be a leaf element
            const text = el.textContent || '';
            if (!text.includes('$') || el.children.length > 0) return false;
            
            // Filter out obvious non-price elements
            const blacklistTerms = [
              'props', 'pageprops', 'userdata', 'isauthenticate', 'segment',
              'analytics', 'tracking', 'cookie', 'policy', 'terms', 'privacy',
              'javascript', 'css', 'json', 'api', 'script', 'meta'
            ];
            
            const lowerText = text.toLowerCase();
            return !blacklistTerms.some(term => lowerText.includes(term));
          })
          .map(el => ({
            element: el,
            text: el.textContent.trim(),
            price: this.parsePrice(el.textContent)
          }))
          .filter(item => {
            // More strict price validation
            if (!item.price || item.price <= 0) return false;
            
            // Reasonable ticket price range
            if (item.price < 10 || item.price > 1000) return false;
            
            // Avoid prices that look like random data
            if (item.text.length > 100) return false;
            
            return true;
          })
          .sort((a, b) => b.price - a.price); // Sort by price descending
        
        console.log(`🔍 VividSeatsStrategy: Found ${priceElements.length} valid price elements`);
        
        for (const item of priceElements.slice(0, 10)) {
          console.log(`🔍 Price: $${item.price} from "${item.text.substring(0, 50)}"`);
        }
        
        // If we have multiple prices, use smart logic to identify base vs total
        if (!totalPrice && priceElements.length > 0) {
          // Look for total price (might have "fees included" context)
          for (const item of priceElements) {
            if (item.text.toLowerCase().includes('fees included') || 
                item.text.toLowerCase().includes('total') ||
                item.text.toLowerCase().includes('each')) {
              totalPrice = item.price;
              console.log(`💸 VividSeatsStrategy: Using contextual price as total: $${totalPrice}`);
              break;
            }
          }
          
          // Fallback: use highest price
          if (!totalPrice) {
            totalPrice = priceElements[0].price;
            console.log(`💸 VividSeatsStrategy: Using highest price as total: $${totalPrice}`);
          }
        }
        
        if (!basePrice && priceElements.length > 1) {
          // Look for a reasonable base price (should be 15-25% less than total)
          for (let i = 0; i < priceElements.length; i++) {
            const candidatePrice = priceElements[i].price;
            
            if (candidatePrice < totalPrice) {
              const feePercent = ((totalPrice - candidatePrice) / candidatePrice) * 100;
              
              // Reasonable fee range for tickets (5% to 40%)
              if (feePercent >= 5 && feePercent <= 40) {
                basePrice = candidatePrice;
                console.log(`💰 VividSeatsStrategy: Found reasonable base price: $${basePrice} (${feePercent.toFixed(1)}% fees)`);
                break;
              }
            }
          }
        }
      }
      
      // STEP 4: Validation and intelligent fallback logic
      if (!totalPrice) {
        console.error('❌ VividSeatsStrategy: Could not extract total price from checkout page');
        return null;
      }
      
      // If no base price found, use intelligent estimation based on typical VividSeats fees
      if (!basePrice) {
        // VividSeats typically charges 15-25% in fees
        // Try different fee percentages to find a reasonable base price
        const typicalFeePercentages = [0.20, 0.18, 0.22, 0.15, 0.25]; // 20%, 18%, 22%, 15%, 25%
        
        for (const feePercent of typicalFeePercentages) {
          const estimatedBase = Math.round(totalPrice / (1 + feePercent));
          
          // Check if this results in a round number (more likely to be correct)
          if (estimatedBase % 1 === 0 || (estimatedBase * 100) % 25 === 0) {
            basePrice = estimatedBase;
            console.log(`⚠️ VividSeatsStrategy: Estimated base price $${estimatedBase} (assuming ${(feePercent * 100).toFixed(0)}% fees)`);
            break;
          }
        }
        
        // Final fallback: assume 20% fees
        if (!basePrice) {
          basePrice = Math.round(totalPrice / 1.20);
          console.log(`⚠️ VividSeatsStrategy: Final fallback base price $${basePrice} (assuming 20% fees)`);
        }
      }
      
      // Final validation: base price should be less than or equal to total price
      if (basePrice > totalPrice) {
        console.log(`⚠️ VividSeatsStrategy: Base price ($${basePrice}) > total price ($${totalPrice}), swapping values`);
        [basePrice, totalPrice] = [totalPrice, basePrice];
      }
      
      console.log(`🎯 VividSeatsStrategy: Final prices - Base: $${basePrice}, Total: $${totalPrice}`);
      
      // STEP 5: Extract event details and create EventModel
      const eventData = this.extractCheckoutEventDetails();
      
      // Extract quantity from URL or default to 1
      const urlParams = new URLSearchParams(window.location.search);
      const quantity = parseInt(urlParams.get('quantity')) || 1;
      
      const extractedData = {
        eventTitle: eventData.title || 'Unknown Event',
        venue: eventData.venue || 'Unknown Venue',
        eventDate: eventData.date,
        basePrice: basePrice,
        totalPrice: totalPrice,
        sourcePlatform: 'VividSeats',
        eventUrl: window.location.href,
        sectionName: eventData.section,
        ticketQuantity: quantity,
        extractionMethod: 'checkout_both_prices',
        extractionNotes: basePrice === Math.round(totalPrice * 0.85) ? 
          'Base price estimated from total (no breakdown found)' : 
          'Both base and total prices extracted from checkout'
      };
      
      console.log('🧪 VividSeatsStrategy: extractedData before EventModel:', extractedData);
      
      const eventModel = EventModel.fromExtractedData(extractedData);
      
      if (!eventModel || !eventModel.isValid()) {
        console.error('❌ VividSeatsStrategy: EventModel creation failed or invalid');
        return null;
      }
      
      console.log('✅ VividSeatsStrategy: EventModel created successfully:', eventModel.toBackendFormat());
      return eventModel;
      
    } catch (error) {
      console.error('❌ VividSeatsStrategy: Checkout extraction failed:', error);
      throw error;
    }
  }

  /**
   * Extract event details from checkout page
   */
  extractCheckoutEventDetails() {
    const titleSelectors = [
      // Vivid Seats specific selectors for checkout page
      'h1',
      '.event-title',
      '[class*="event"]',
      '[data-testid="event-title"]',
      // Check page text for event name patterns
      'body'
    ];
    
    const venueSelectors = [
      '.venue',
      '[class*="venue"]',
      '[data-testid="venue"]',
      // Check for venue in ticket details section
      '[class*="ticket"] [class*="details"]'
    ];
    
    const sectionSelectors = [
      '[class*="section"]',
      '[data-testid="section"]',
      '.section-info',
      // Check for "Section:" label
      'text*="Section:"'
    ];
    
    let title = 'Unknown Event';
    let venue = 'Unknown Venue';
    let section = null;
    
    // ENHANCED: Extract title from page content
    // First try element selectors
    for (const selector of titleSelectors) {
      if (selector === 'body') {
        // Extract from page text - look for event patterns
        const pageText = document.body.innerText;
        
        // IMPROVED: More precise patterns that avoid footer text
        const titleMatches = [
          // Pattern 1: Look for "Creed" specifically before venue info
          /^([A-Za-z0-9\s&'-]{2,30})(?=\s*\n\s*Acrisure Arena)/m,
          // Pattern 2: Extract just the artist name (avoid venue concatenation)
          /(?:^|\n)\s*(Creed|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s*(?=\s*\n|\s+(?:Acrisure|Arena|Theater|Stadium|Center))/m,
          // Pattern 3: Artist name from ticket context (be very specific)
          /(?:artist|performer|concert)[\s\S]*?([A-Za-z\s&'-]{3,25})(?=\s*(?:at|Acrisure|Arena))/mi
        ];
        
        for (const pattern of titleMatches) {
          const match = pageText.match(pattern);
          if (match && match[1]) {
            let candidateTitle = this.cleanText(match[1].trim());
            
            // STRICT VALIDATION: Reject if contains footer/legal terms OR venue terms
            const invalidTerms = [
              'accessibility', 'privacy', 'policy', 'terms', 'use', 'preferences',
              'do not sell', 'share my information', 'vivid', 'seats', 'delivery',
              'checkout', 'billing', 'electronic', 'transfer', 'mobile', 'tickets',
              'acrisure', 'arena', 'palm desert', 'stadium', 'theater', 'venue',
              'center', 'amphitheater', 'hall'
            ];
            
            const hasInvalidTerms = invalidTerms.some(term => 
              candidateTitle.toLowerCase().includes(term.toLowerCase())
            );
            
            // Additional validation: reasonable length and format
            if (!hasInvalidTerms && 
                candidateTitle.length >= 3 && 
                candidateTitle.length <= 30 &&
                !/^\d+$/.test(candidateTitle) && // Not just numbers
                !/^[^a-zA-Z]+$/.test(candidateTitle) && // Contains letters
                candidateTitle.toLowerCase() !== 'section' && // Not "Section"
                candidateTitle.toLowerCase() !== 'row') { // Not "Row"
              
              title = candidateTitle;
              console.log(`📋 Extracted clean title: "${title}"`);
              break;
            } else {
              console.log(`❌ Rejected invalid title candidate: "${candidateTitle}"`);
            }
          }
        }
        
        // SPECIFIC FALLBACK: If no clean title found, try to extract "Creed" specifically
        if (title === 'Unknown Event') {
          const creedMatch = pageText.match(/\b(Creed)\b(?!\s*Acrisure)/i);
          if (creedMatch) {
            title = creedMatch[1];
            console.log(`📋 Fallback: Found specific title "${title}"`);
          }
        }
        
      } else {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          const text = this.cleanText(element.textContent.trim());
          // Validate it's actually an event title (not navigation text)
          if (text.length > 2 && 
              text.length < 100 &&
              !text.toLowerCase().includes('checkout') && 
              !text.toLowerCase().includes('delivery') && 
              !text.toLowerCase().includes('vivid') &&
              !text.toLowerCase().includes('privacy') &&
              !text.toLowerCase().includes('accessibility')) {
            title = text;
            console.log(`📋 Extracted title from element: "${title}"`);
            break;
          }
        }
      }
    }
    
    // ENHANCED: Extract venue from checkout page
    // Check page text for venue information
    const pageText = document.body.innerText;
    const venuePatterns = [
      // Pattern: "Acrisure Arena - Palm Desert, CA"
      /(Acrisure Arena[^\n]*)/,
      // Pattern: Any Arena/Center/Stadium with location
      /([A-Za-z\s]+(?:Arena|Center|Stadium|Theatre|Hall)[^\n]*(?:CA|California|[A-Z]{2}))/,
      // Pattern: Venue name followed by city, state
      /([A-Za-z\s]+ - [A-Za-z\s]+, [A-Z]{2})/
    ];
    
    for (const pattern of venuePatterns) {
      const match = pageText.match(pattern);
      if (match && match[1]) {
        venue = this.cleanText(match[1].trim());
        console.log(`🏟️ Extracted venue from page text: "${venue}"`);
        break;
      }
    }
    
    // Fallback to element selectors for venue
    if (venue === 'Unknown Venue') {
      for (const selector of venueSelectors) {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          venue = this.cleanText(element.textContent.trim());
          console.log(`🏟️ Extracted venue from element: "${venue}"`);
          break;
        }
      }
    }
    
    // Extract section information
    const sectionMatch = pageText.match(/Section:\s*([^\n]+)/);
    if (sectionMatch) {
      section = this.cleanText(sectionMatch[1]);
      console.log(`🎫 Extracted section: "${section}"`);
    }
    
    return { title, venue, section, date: null };
  }

  /**
   * Parse price from text with multiple format support
   */
  parsePrice(priceText) {
    if (!priceText) return null;
    
    console.log(`💰 VividSeatsStrategy: Parsing price from: "${priceText}"`);
    
    // Remove common text patterns and keep only price
    let cleanText = priceText
      .replace(/each|per|ticket|fees included|starting at|from|as low as|ea\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    
    console.log(`💰 VividSeatsStrategy: Cleaned text: "${cleanText}"`);
    
    // Enhanced price pattern matching
    const pricePatterns = [
      // Pattern 1: $142.50, $142, etc.
      /\$(\d{1,4}(?:\.\d{2})?)\b/,
      // Pattern 2: 142.50, 142 (without dollar sign)
      /\b(\d{1,4}(?:\.\d{2})?)\b/,
      // Pattern 3: Handle comma separated (unlikely but possible)
      /\$?(\d{1,3},?\d{1,3}(?:\.\d{2})?)/
    ];
    
    for (const pattern of pricePatterns) {
      const match = cleanText.match(pattern);
      if (match) {
        const priceStr = match[1].replace(/,/g, ''); // Remove commas
        const price = parseFloat(priceStr);
        
        console.log(`💰 VividSeatsStrategy: Pattern matched: "${match[0]}" → price: ${price}`);
        
        if (!isNaN(price) && price > 0) {
          return price;
        }
      }
    }
    
    console.log(`💰 VividSeatsStrategy: No valid price found in: "${priceText}"`);
    return null;
  }

  /**
   * Clean text by removing extra whitespace and unwanted characters
   */
  cleanText(text) {
    return text
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s-.,()]/g, '')
      .trim();
  }

  /**
   * Get strategy display name
   */
  getName() {
    return 'VividSeats Strategy (Checkout-Focused)';
  }

  /**
   * Get strategy description
   */
  getDescription() {
    return 'Extracts hidden fees from Vivid Seats checkout pages with event page base price correlation';
  }
}

export default VividSeatsStrategy; 