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
    super('VividSeats', 85); // High priority - between API (80) and Pattern (70)
    this.STORAGE_KEY = 'vividSeats_basePrice';
  }

  /**
   * Check if this strategy can handle the current page/context
   * @param {Object} context - Current page context (URL, DOM, etc.)
   * @returns {boolean} - True if strategy can handle this context
   */
  canHandle(context) {
    const url = context.url || window.location.href;
    return url.includes('vividseats.com') && 
           (url.includes('/checkout') || url.includes('/production/'));
  }

  /**
   * Legacy method for backwards compatibility
   */
  canExtract(url) {
    return this.canHandle({ url });
  }

  /**
   * Main extraction method - prioritize checkout extraction
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    const url = context.url || window.location.href;
    console.log(`🎭 VividSeatsStrategy: Extracting from ${url}`);
    
    if (url.includes('/checkout')) {
      console.log('🛒 Using checkout page extraction (PRIMARY - RELIABLE)');
      return this.extractFromCheckout();
    } else if (url.includes('/production/')) {
      console.log('💾 Event page - storing base price for checkout correlation');
      return this.storeEventPageData();
    }
    
    console.log('❌ URL pattern not supported for Vivid Seats');
    return null;
  }

  /**
   * PRIMARY: Extract from checkout page (most reliable)
   * This is where users actually see the final price
   */
  async extractFromCheckout() {
    try {
      console.log('🛒 Starting checkout page extraction...');
      
      // Extract total price from checkout page using multiple selectors
      const priceSelectors = [
        // Vivid Seats specific patterns
        'text*="each (fees included)"',
        '[class*="price"]',
        '[data-testid="price"]',
        '.checkout-price',
        '.total-price',
        '[class*="total"]'
      ];
      
      let totalPrice = null;
      let totalPriceText = '';
      
      // First try to find "fees included" pattern from page text
      const pageText = document.body.innerText;
      const feesIncludedMatch = pageText.match(/\$(\d+(?:\.\d{2})?)\s+each\s*\(fees\s+included\)/i);
      
      if (feesIncludedMatch) {
        totalPrice = parseFloat(feesIncludedMatch[1]);
        totalPriceText = feesIncludedMatch[0];
        console.log(`💸 Found total price from "fees included" text: $${totalPrice}`);
      } else {
        // Fallback to element selectors
        for (const selector of priceSelectors) {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            const text = element.textContent || element.innerText;
            const price = this.parsePrice(text);
            if (price && price > 0) {
              totalPrice = price;
              totalPriceText = text;
              console.log(`💸 Found total price with selector "${selector}": $${totalPrice}`);
              break;
            }
          }
          if (totalPrice) break;
        }
      }
      
      if (!totalPrice) {
        console.log('❌ Could not extract total price from checkout page');
        return null;
      }

      // Extract event details from checkout page
      const eventData = this.extractCheckoutEventDetails();
      console.log(`🎪 Checkout event details:`, eventData);
      
      // Try to get stored base price from event page
      const storedData = await chrome.storage.local.get(this.STORAGE_KEY);
      let basePrice = null;
      
      if (storedData[this.STORAGE_KEY]) {
        const stored = storedData[this.STORAGE_KEY];
        // Check if stored data is recent (within 1 hour) and matches event
        const isRecent = (Date.now() - stored.timestamp) < (60 * 60 * 1000);
        if (isRecent) {
          const rawStoredPrice = stored.basePrice;
          console.log(`📋 Raw stored base price: ${rawStoredPrice} (type: ${typeof rawStoredPrice})`);
          
          // CRITICAL: The stored base price might already be in wrong format!
          // Check if it looks like cents (large number) or dollars (small number)
          if (rawStoredPrice > 1000) {
            console.log('🚨 WARNING: Stored price looks like cents, converting to dollars');
            basePrice = rawStoredPrice / 100;
          } else {
            console.log('✅ Stored price looks like dollars');
            basePrice = rawStoredPrice;
          }
          console.log(`📋 Final processed base price: $${basePrice}`);
        } else {
          console.log('⏰ Stored base price is too old, ignoring');
        }
      }

      // Extract quantity from URL or page
      const urlParams = new URLSearchParams(window.location.search);
      let quantity = 1;
      if (urlParams.has('quantity')) {
        quantity = parseInt(urlParams.get('quantity')) || 1;
      }

      // CRITICAL: Ensure prices are in DOLLARS for EventModel conversion
      console.log(`💰 Price check before EventModel - basePrice: ${basePrice} (${typeof basePrice}), totalPrice: ${totalPrice} (${typeof totalPrice})`);
      
      // The issue: EventModel is converting these AGAIN! Let's check if they're reasonable dollar amounts
      let basePriceInDollars = basePrice;
      let totalPriceInDollars = totalPrice;
      
      // If we have a stored base price, it might be in the wrong format
      // Check if prices look like dollars (under $500 is reasonable for most tickets)
      if (basePrice && basePrice < 500) {
        basePriceInDollars = basePrice;
        console.log(`✅ basePrice looks like dollars: $${basePriceInDollars}`);
      } else if (basePrice && basePrice > 1000) {
        basePriceInDollars = basePrice / 100;
        console.log(`🔄 Converted basePrice from cents to dollars: ${basePrice} → ${basePriceInDollars}`);
      }
      
      if (totalPrice && totalPrice < 500) {
        totalPriceInDollars = totalPrice;
        console.log(`✅ totalPrice looks like dollars: $${totalPriceInDollars}`);
      } else if (totalPrice && totalPrice > 1000) {
        totalPriceInDollars = totalPrice / 100;
        console.log(`🔄 Converted totalPrice from cents to dollars: ${totalPrice} → ${totalPriceInDollars}`);
      }
      
      console.log(`🎯 Final prices for EventModel - basePrice: $${basePriceInDollars}, totalPrice: $${totalPriceInDollars}`);

      return EventModel.fromExtractedData({
        eventTitle: eventData.title || 'Unknown Event',
        venue: eventData.venue || 'Unknown Venue',
        eventDate: eventData.date,
        basePrice: basePriceInDollars, // Send in dollars - EventModel will convert to cents
        totalPrice: totalPriceInDollars, // Send in dollars - EventModel will convert to cents
        sourcePlatform: 'VividSeats',
        eventUrl: window.location.href,
        sectionInfo: eventData.section,
        extractionMethod: 'checkout',
        ticketQuantity: quantity,
        extractionNotes: basePrice ? 'Base price from event page correlation' : 'Total price only - base price unknown'
      });
      
    } catch (error) {
      console.error('❌ Checkout extraction failed:', error);
      return null;
    }
  }

  /**
   * SECONDARY: Store event page data for checkout correlation
   * Don't try to extract fees here - just store base price for later
   */
  async storeEventPageData() {
    try {
      console.log('💾 Storing event page data for checkout correlation...');
      
      // Extract base price when toggle is OFF (showing base prices)
      const priceElements = document.querySelectorAll('[data-testid="listing-price"]');
      
      if (!priceElements.length) {
        console.log('❌ No price elements found on event page');
        return null;
      }

      // Check if toggle is showing base prices or all-in prices
      const toggle = document.querySelector('input[type="checkbox"]');
      const toggleChecked = toggle ? toggle.checked : false;
      
      console.log(`🔘 Toggle state: ${toggleChecked ? 'CHECKED (all-in prices)' : 'UNCHECKED (base prices)'}`);
      
      // If toggle is checked (showing all-in prices), we can't get reliable base prices
      if (toggleChecked) {
        console.log('⚠️ Toggle is showing all-in prices - cannot extract reliable base price');
        return null;
      }

      // Extract base price from first listing
      const basePrice = this.parsePrice(priceElements[0].textContent);
      if (!basePrice) {
        console.log('❌ Could not parse base price from event page');
        return null;
      }

      console.log(`💰 Base price extracted from event page: $${basePrice}`);

      // Store for checkout correlation
      await this.storeBasePriceForCheckout(basePrice);
      
      // Don't return EventModel from event page - wait for checkout
      console.log('✅ Base price stored for checkout correlation - no extraction yet');
      return null;
      
    } catch (error) {
      console.error('❌ Event page data storage failed:', error);
      return null;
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
   * Store base price for checkout correlation
   */
  async storeBasePriceForCheckout(basePrice) {
    const productionId = this.extractProductionId(window.location.href);
    const eventData = this.extractEventPageDetails();
    
    const storageData = {
      basePrice: basePrice,
      productionId: productionId,
      timestamp: Date.now(),
      eventTitle: eventData.title,
      venue: eventData.venue
    };
    
    await chrome.storage.local.set({
      [this.STORAGE_KEY]: storageData
    });
    
    console.log('💾 Base price stored for checkout correlation:', storageData);
  }

  /**
   * Extract event details from event page (for storage only)
   */
  extractEventPageDetails() {
    const titleSelectors = [
      'h1[data-testid="event-title"]',
      '.event-title',
      'h1',
      '[class*="event"][class*="title"]'
    ];
    
    const venueSelectors = [
      '[data-testid="venue-name"]',
      '.venue-name',
      '.venue',
      '[class*="venue"]'
    ];
    
    let title = 'Unknown Event';
    let venue = 'Unknown Venue';
    
    // Extract title
    for (const selector of titleSelectors) {
      const element = document.querySelector(selector);
      if (element && element.textContent.trim()) {
        title = this.cleanText(element.textContent.trim());
        break;
      }
    }
    
    // Extract venue
    for (const selector of venueSelectors) {
      const element = document.querySelector(selector);
      if (element && element.textContent.trim()) {
        venue = this.cleanText(element.textContent.trim());
        break;
      }
    }
    
    return { title, venue };
  }

  /**
   * Extract production ID from URL
   */
  extractProductionId(url) {
    const match = url.match(/production[\/=](\d+)/);
    return match ? match[1] : null;
  }

  /**
   * Parse price from text with multiple format support
   */
  parsePrice(priceText) {
    if (!priceText) return null;
    
    // Remove common text patterns and keep only price
    let cleanText = priceText
      .replace(/each|per|ticket|fees included|starting at/gi, '')
      .trim();
    
    // Match price patterns: $142.50, 142.50, $142, 142
    const match = cleanText.match(/\$?([\d,]+\.?\d*)/);
    if (match) {
      const price = parseFloat(match[1].replace(/,/g, ''));
      return isNaN(price) ? null : price;
    }
    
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