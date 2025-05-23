/**
 * BasicTicketStrategy.js - SeatGeek Price Extraction Strategy
 * 
 * This strategy extracts ticket pricing information from SeatGeek ticket details pages
 * where users can see the price breakdown (base price + fees = total price).
 */

export class BasicTicketStrategy {
  constructor() {
    this.platformName = 'SeatGeek';
    this.platformDomain = 'seatgeek.com';
    console.log('[BasicTicketStrategy] Initialized for SeatGeek extraction');
  }

  /**
   * Check if current page is a supported SeatGeek ticket page
   * @returns {boolean} True if page can be extracted from
   */
  canExtract() {
    const hostname = window.location.hostname;
    const pathname = window.location.pathname;
    const pageTitle = document.title;
    const href = window.location.href;
    
    console.log('[BasicTicketStrategy] Checking extraction capability:', {
      hostname,
      pathname,
      pageTitle,
      href
    });
    
    // Check for test page (for development/testing)
    const isTestPage = pageTitle.includes('SeatGeek') || 
                      document.querySelector('[data-testid="event-title"]') ||
                      hostname === 'localhost' ||
                      hostname === '127.0.0.1' ||
                      pathname.includes('test-seatgeek') ||
                      href.includes('test-seatgeek-page.html') ||
                      href.startsWith('file://') && pageTitle.includes('SeatGeek');
    
    console.log('[BasicTicketStrategy] Test page check:', {
      titleIncludesSeatGeek: pageTitle.includes('SeatGeek'),
      hasEventTitleElement: !!document.querySelector('[data-testid="event-title"]'),
      isLocalhost: hostname === 'localhost' || hostname === '127.0.0.1',
      pathIncludesTest: pathname.includes('test-seatgeek'),
      hrefIncludesTest: href.includes('test-seatgeek-page.html'),
      isFileUrl: href.startsWith('file://'),
      isTestPage
    });
    
    // Check if we're on SeatGeek domain
    if (!hostname.includes('seatgeek.com') && !isTestPage) {
      console.log('[BasicTicketStrategy] Not SeatGeek domain and not test page, cannot extract');
      return false;
    }
    
    // Check for ticket details/checkout pages (not home/search pages)
    const supportedPaths = [
      '/checkout',           // Checkout page
      '/events/',           // Event details pages
      '/performers/',       // Performer event pages
      '/venues/',           // Venue event pages
      'test-seatgeek'       // Test pages
    ];
    
    const isSupported = supportedPaths.some(path => pathname.includes(path)) || isTestPage;
    console.log('[BasicTicketStrategy] Can extract:', isSupported, 'from', pathname, 'isTestPage:', isTestPage);
    return isSupported;
  }

  /**
   * Extract pricing and event information from the current SeatGeek page
   * @returns {Object|null} Extracted data or null if extraction failed
   */
  extract() {
    console.log('[BasicTicketStrategy] Starting extraction on:', window.location.href);

    try {
      const extractedData = {
        platform: this.platformName,
        url: window.location.href,
        extractedAt: new Date().toISOString()
      };

      // Extract event information
      this.extractEventInfo(extractedData);
      
      // Extract pricing information
      this.extractPricingInfo(extractedData);
      
      // Extract seat/section information
      this.extractSeatInfo(extractedData);
      
      // Validate that we have the minimum required data
      if (!this.validateExtraction(extractedData)) {
        console.warn('[BasicTicketStrategy] Extraction validation failed:', extractedData);
        return null;
      }

      console.log('[BasicTicketStrategy] Successfully extracted:', extractedData);
      return extractedData;

    } catch (error) {
      console.error('[BasicTicketStrategy] Extraction error:', error);
      return null;
    }
  }

  /**
   * Extract event title, venue, and date information
   * @param {Object} data - Object to populate with extracted data
   */
  extractEventInfo(data) {
    // Try multiple selectors for event title
    const titleSelectors = [
      'h1[data-testid="event-title"]',           // New SeatGeek format
      'h1.event-title',                          // Legacy format
      'h1[class*="title"]',                      // Generic title class
      '.event-info h1',                          // Event info section
      '[data-testid*="title"] h1',              // Data testid variants
      'h1'                                       // Fallback to any h1
    ];
    
    data.title = this.extractTextFromSelectors(titleSelectors);

    // Try multiple selectors for venue
    const venueSelectors = [
      '[data-testid="venue-name"]',              // New SeatGeek format
      '.venue-name',                             // Legacy format
      '[data-testid*="venue"]',                  // Data testid variants
      '[class*="venue"]',                        // Generic venue class
      '.event-info .venue'                       // Event info section
    ];
    
    data.venue = this.extractTextFromSelectors(venueSelectors);

    // Try multiple selectors for event date
    const dateSelectors = [
      '[data-testid="event-date"]',              // New SeatGeek format
      '.event-date',                             // Legacy format
      '[data-testid*="date"]',                   // Data testid variants
      '.date-time',                              // Generic date class
      '.event-info .date'                        // Event info section
    ];
    
    data.date = this.extractTextFromSelectors(dateSelectors);
    
    console.log('[BasicTicketStrategy] Event info:', {
      title: data.title,
      venue: data.venue,
      date: data.date
    });
  }

  /**
   * Extract base price and total price information
   * @param {Object} data - Object to populate with extracted data
   */
  extractPricingInfo(data) {
    // Look for checkout/price breakdown section first
    this.extractCheckoutPricing(data);
    
    // If checkout pricing not found, try ticket listing pricing
    if (!data.basePrice || !data.totalPrice) {
      this.extractListingPricing(data);
    }
    
    console.log('[BasicTicketStrategy] Pricing info:', {
      basePrice: data.basePrice,
      totalPrice: data.totalPrice,
      fees: data.fees
    });
  }

  /**
   * Extract pricing from checkout/price breakdown sections
   * @param {Object} data - Object to populate with extracted data
   */
  extractCheckoutPricing(data) {
    // Look for price breakdown in checkout flow
    const basePriceSelectors = [
      '[data-testid="base-price"] .price',       // Specific base price
      '[data-testid*="ticket-price"]',           // Ticket price element
      '.line-item.base-price .amount',           // Line item format
      '.price-breakdown .base .amount',          // Price breakdown section
      '[class*="base-price"] [class*="amount"]'  // Generic base price
    ];
    
    const totalPriceSelectors = [
      '[data-testid="total-price"] .price',      // Specific total price
      '[data-testid*="total"]',                  // Total price element
      '.line-item.total .amount',                // Line item total
      '.price-breakdown .total .amount',         // Price breakdown total
      '[class*="total-price"] [class*="amount"]', // Generic total price
      '.checkout-summary .total .price'          // Checkout summary
    ];

    data.basePrice = this.extractPriceFromSelectors(basePriceSelectors);
    data.totalPrice = this.extractPriceFromSelectors(totalPriceSelectors);
  }

  /**
   * Extract pricing from ticket listing pages
   * @param {Object} data - Object to populate with extracted data
   */
  extractListingPricing(data) {
    // Look for pricing in ticket listings
    const priceSelectors = [
      '.ticket-price .price',                    // Ticket price class
      '[data-testid*="price"] .amount',          // Price with data testid
      '.listing-price',                          // Listing price
      '[class*="price"]:not([class*="old"])',    // Generic price (not old price)
    ];

    // For listings, we might only have one price visible
    const extractedPrice = this.extractPriceFromSelectors(priceSelectors);
    
    if (extractedPrice && !data.totalPrice) {
      // Assume this is the total price, estimate base price
      data.totalPrice = extractedPrice;
      // Estimate base price as 85% of total (assuming ~15% fees)
      data.basePrice = Math.round(extractedPrice * 0.85);
    }
  }

  /**
   * Extract seat/section information
   * @param {Object} data - Object to populate with extracted data
   */
  extractSeatInfo(data) {
    const sectionSelectors = [
      '[data-testid="section-name"]',            // Section name
      '.section-info .section',                  // Section info
      '[class*="section"]'                       // Generic section
    ];
    
    const rowSelectors = [
      '[data-testid="row-name"]',                // Row name
      '.section-info .row',                      // Row info
      '[class*="row"]'                           // Generic row
    ];
    
    const seatSelectors = [
      '[data-testid="seat-numbers"]',            // Seat numbers
      '.section-info .seats',                    // Seat info
      '[class*="seat"]'                          // Generic seats
    ];

    data.section = this.extractTextFromSelectors(sectionSelectors);
    data.row = this.extractTextFromSelectors(rowSelectors);
    data.seats = this.extractTextFromSelectors(seatSelectors);
  }

  /**
   * Extract text from multiple selectors (first match wins)
   * @param {Array} selectors - CSS selectors to try
   * @returns {string|null} Extracted text or null
   */
  extractTextFromSelectors(selectors) {
    for (const selector of selectors) {
      try {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          return element.textContent.trim();
        }
      } catch (error) {
        console.debug('[BasicTicketStrategy] Selector failed:', selector, error);
      }
    }
    return null;
  }

  /**
   * Extract price from multiple selectors and parse as number
   * @param {Array} selectors - CSS selectors to try
   * @returns {number|null} Extracted price in dollars or null
   */
  extractPriceFromSelectors(selectors) {
    for (const selector of selectors) {
      try {
        const element = document.querySelector(selector);
        if (element && element.textContent) {
          const price = this.parsePrice(element.textContent);
          if (price > 0) {
            return price;
          }
        }
      } catch (error) {
        console.debug('[BasicTicketStrategy] Price selector failed:', selector, error);
      }
    }
    return null;
  }

  /**
   * Parse price text and convert to number (in dollars)
   * @param {string} priceText - Text containing price
   * @returns {number} Price in dollars
   */
  parsePrice(priceText) {
    if (!priceText) return 0;
    
    // Remove currency symbols, commas, and extra whitespace
    const cleanText = priceText.replace(/[$,\s]/g, '');
    
    // Extract number (handles formats like "142.50", "142", ".50")
    const match = cleanText.match(/(\d+\.?\d*)/);
    
    if (match) {
      return parseFloat(match[1]);
    }
    
    return 0;
  }

  /**
   * Validate that extraction contains minimum required data
   * @param {Object} data - Extracted data to validate
   * @returns {boolean} True if data is valid for processing
   */
  validateExtraction(data) {
    // Must have platform and URL
    if (!data.platform || !data.url) {
      return false;
    }
    
    // Must have at least total price OR both base and total prices
    if (!data.totalPrice && !(data.basePrice && data.totalPrice)) {
      console.warn('[BasicTicketStrategy] Missing required pricing data');
      return false;
    }
    
    // If we have both prices, total should be >= base
    if (data.basePrice && data.totalPrice && data.totalPrice < data.basePrice) {
      console.warn('[BasicTicketStrategy] Invalid pricing: total < base');
      return false;
    }
    
    return true;
  }

  /**
   * Get a human-readable summary of extracted data
   * @param {Object} data - Extracted data
   * @returns {string} Summary string
   */
  getSummary(data) {
    const title = data.title || 'Unknown Event';
    const venue = data.venue || 'Unknown Venue';
    const basePrice = data.basePrice ? `$${data.basePrice.toFixed(2)}` : 'Unknown';
    const totalPrice = data.totalPrice ? `$${data.totalPrice.toFixed(2)}` : 'Unknown';
    
    return `${title} at ${venue} - ${basePrice} → ${totalPrice}`;
  }
} 