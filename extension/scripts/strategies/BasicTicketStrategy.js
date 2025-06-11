/**
 * BasicTicketStrategy.js - SeatGeek DOM-based Price Extraction Strategy
 * 
 * This strategy extracts ticket pricing information from SeatGeek ticket details pages
 * using DOM selectors to find price breakdown (base price + fees = total price).
 * 
 * Extends ExtractionStrategy to provide consistent plugin interface.
 */

import { ExtractionStrategy } from './ExtractionStrategy.js';

export class BasicTicketStrategy extends ExtractionStrategy {
  constructor() {
    super('BasicTicketStrategy', 60); // Higher priority than API strategies for DOM extraction
    this.supportedPlatforms = ['SeatGeek'];
    this.platformName = 'SeatGeek';
    this.platformDomain = 'seatgeek.com';
    this.log('Initialized for SeatGeek DOM extraction');
  }

  /**
   * Check if this strategy can handle the current page/context
   * @param {Object} context - Current page context (URL, DOM, etc.)
   * @returns {boolean} True if strategy can handle this context
   */
  canHandle(context) {
    const hostname = window.location.hostname;
    const pathname = window.location.pathname;
    const pageTitle = document.title;
    const href = window.location.href;
    
    this.log('Checking extraction capability', {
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
    
    this.log('Test page check', {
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
      this.log('Not SeatGeek domain and not test page, cannot extract');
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
    this.log('Can handle', { isSupported, pathname, isTestPage });
    return isSupported;
  }

  /**
   * Extract ticket data from the current context
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    this.log('Starting extraction on', window.location.href);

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
      
      // Convert to EventModel format
      const eventModelData = this.convertToEventModelFormat(extractedData);
      
      // Validate using parent class validation
      if (!this.validateExtractedData(eventModelData)) {
        this.logError('Extraction validation failed', extractedData);
        return null;
      }

      this.log('Successfully extracted', eventModelData);
      return eventModelData;

    } catch (error) {
      this.logError('Extraction error', { error: error.message, stack: error.stack });
      return null;
    }
  }

  /**
   * Extract event title, venue, and date information
   * @param {Object} data - Object to populate with extracted data
   */
  extractEventInfo(data) {
    this.log('Extracting event info...');
    
    // Try multiple selectors for event title
    const titleSelectors = [
      'h1[data-testid="event-title"]',           // New SeatGeek format
      'h1.event-title',                          // Legacy format
      'h1[class*="title"]',                      // Generic title class
      '.event-info h1',                          // Event info section
      '[data-testid*="title"] h1',              // Data testid variants
      'h1',                                      // Fallback to any h1
      // Additional selectors for checkout pages
      '[data-testid*="event"] h1',              // Event-related elements
      '[data-testid*="event"] h2',              // Event-related h2 elements
      '.checkout-event-title',                   // Checkout-specific title
      '.event-summary h1',                       // Event summary section
      '.event-summary h2',                       // Event summary h2
      '.ticket-details h1',                      // Ticket details section
      '.ticket-details h2',                      // Ticket details h2
      '[class*="event-name"]',                   // Event name classes
      '[class*="performer"]',                    // Performer classes
      '.order-summary h1',                       // Order summary
      '.order-summary h2'                        // Order summary h2
    ];
    
    data.title = this.extractTextFromSelectors(titleSelectors);
    
    // If title is still generic or empty, try to extract from page structure
    if (!data.title || data.title === 'Unknown Event' || data.title.length < 3) {
      // Look for the main heading that's not "SeatGeek" or generic text
      const headings = document.querySelectorAll('h1, h2, h3, h4');
      for (const heading of headings) {
        const text = heading.textContent.trim();
        if (text && 
            text !== 'SeatGeek' && 
            text !== 'Checkout' && 
            text !== 'Order Summary' &&
            text !== 'Billing information' &&
            text !== 'Mobile tickets' &&
            text !== 'In hand date' &&
            text !== 'Notes from the seller' &&
            text !== 'Secure Checkout' &&
            text !== 'Payment' &&
            text !== 'Delivery' &&
            text !== 'Credit card' &&
            text !== 'Credit Card' &&
            text !== 'Payment method' &&
            text !== 'Payment Method' &&
            text !== 'Billing' &&
            text !== 'Card' &&
            text.length > 2 &&
            !text.includes('$') &&
            !text.toLowerCase().includes('total') &&
            !text.toLowerCase().includes('fee') &&
            !text.toLowerCase().includes('billing') &&
            !text.toLowerCase().includes('mobile') &&
            !text.toLowerCase().includes('notes') &&
            !text.toLowerCase().includes('hand date') &&
            !text.toLowerCase().includes('checkout') &&
            !text.toLowerCase().includes('payment') &&
            !text.toLowerCase().includes('delivery') &&
            !text.toLowerCase().includes('credit') &&
            !text.toLowerCase().includes('card') &&
            !text.toLowerCase().includes('method')) {
          data.title = text;
          this.log('Found title in heading', { title: data.title });
          break;
        }
      }
    }

    // Enhanced: Try to extract from URL parameters (checkout pages often have event info in URL)
    if (!data.title || data.title === 'Unknown Event' || data.title.includes('Billing') || data.title.length < 3) {
      const url = window.location.href;
      const urlParams = new URLSearchParams(window.location.search);
      
      this.log('Attempting URL-based title extraction', { url, urlParams: Object.fromEntries(urlParams) });
      
      // Check for event ID in URL and try to find corresponding event info on page
      const eventId = urlParams.get('eid') || urlParams.get('event_id');
      if (eventId) {
        this.log('Found event ID in URL', { eventId });
        // Look for any text on the page that might be the event title
        // This is more aggressive - look for any substantial text that could be an event name
        const allText = document.body.textContent || '';
        const lines = allText.split('\n').map(line => line.trim()).filter(line => line.length > 3);
        
        for (const line of lines) {
          // Look for lines that could be event titles (artist names, event names)
          if (line.length > 3 && line.length < 100 && // Reasonable length
              !line.includes('$') && // Not a price
              !line.toLowerCase().includes('checkout') &&
              !line.toLowerCase().includes('billing') &&
              !line.toLowerCase().includes('payment') &&
              !line.toLowerCase().includes('total') &&
              !line.toLowerCase().includes('fee') &&
              !line.toLowerCase().includes('seatgeek') &&
              !line.toLowerCase().includes('secure') &&
              !line.toLowerCase().includes('order') &&
              !line.toLowerCase().includes('summary') &&
              !line.toLowerCase().includes('mobile') &&
              !line.toLowerCase().includes('ticket') &&
              !line.toLowerCase().includes('delivery') &&
              !line.toLowerCase().includes('notes') &&
              !line.toLowerCase().includes('seller') &&
              !line.toLowerCase().includes('hand date') &&
              !line.toLowerCase().includes('credit') &&
              !line.toLowerCase().includes('card') &&
              !line.toLowerCase().includes('method') &&
              !line.toLowerCase().includes('visa') &&
              !line.toLowerCase().includes('mastercard') &&
              !line.toLowerCase().includes('american express') &&
              !line.toLowerCase().includes('discover') &&
              !/^\d+$/.test(line) && // Not just numbers
              !/^[A-Z]{2,}$/.test(line) && // Not all caps abbreviations
              line.split(' ').length <= 6) { // Not too many words (likely not a sentence)
            
            // Additional validation - check if this could be an artist/event name
            const words = line.split(' ');
            const hasCapitalizedWords = words.some(word => word.charAt(0) === word.charAt(0).toUpperCase());
            
            // Enhanced validation: check if it looks like an artist/event name
            const looksLikeEventName = (
              hasCapitalizedWords && 
              !line.toLowerCase().includes('information') &&
              !line.toLowerCase().includes('details') &&
              !line.toLowerCase().includes('section') &&
              !line.toLowerCase().includes('row') &&
              !line.toLowerCase().includes('seat') &&
              !line.toLowerCase().includes('quantity') &&
              !line.toLowerCase().includes('price') &&
              !line.toLowerCase().includes('each') &&
              !line.toLowerCase().includes('incl') &&
              !line.toLowerCase().includes('fees') &&
              !line.toLowerCase().includes('taxes')
            );
            
            if (looksLikeEventName) {
              data.title = line;
              this.log('Extracted title from page text analysis', { title: data.title });
              break;
            }
          }
        }
      }
      
      // Look for event info in URL or page title
      const pageTitle = document.title;
      this.log('Checking page title for event name', { pageTitle });
      
      if (pageTitle && !pageTitle.includes('SeatGeek') && !pageTitle.includes('Checkout') && !pageTitle.includes('Billing')) {
        // Try multiple patterns for page title extraction
        const titlePatterns = [
          /^([^-|]+)\s*(?:tickets?|at)/i,  // "Ne-Yo tickets" or "Ne-Yo at"
          /^([^-|]+)\s*-/,                 // "Ne-Yo - Morongo Casino"
          /^([^|]+)\s*\|/,                 // "Ne-Yo | SeatGeek"
          /^([^-|]+)/                      // Fallback: everything before dash or pipe
        ];
        
        for (const pattern of titlePatterns) {
          const titleMatch = pageTitle.match(pattern);
          if (titleMatch) {
            let extractedTitle = titleMatch[1].trim();
            // Clean up common suffixes
            extractedTitle = extractedTitle.replace(/\s+tickets?$/i, '');
            extractedTitle = extractedTitle.replace(/\s+in\s+[A-Za-z\s,]+$/i, ''); // Remove "in City, State"
            
            if (extractedTitle.length > 2 && 
                !extractedTitle.toLowerCase().includes('billing') &&
                !extractedTitle.toLowerCase().includes('checkout') &&
                !extractedTitle.toLowerCase().includes('seatgeek') &&
                !extractedTitle.toLowerCase().includes('secure')) {
              data.title = extractedTitle;
              this.log('Extracted title from page title with pattern', { 
                pattern: pattern.toString(), 
                title: data.title 
              });
              break;
            }
          }
        }
      }
      
      // If still no title, try to find it in the URL path
      if (!data.title || data.title === 'Unknown Event' || data.title.includes('Billing')) {
        const pathname = window.location.pathname;
        // Look for performer or event names in URL path
        const urlMatch = pathname.match(/\/(?:events|performers)\/([^\/]+)/);
        if (urlMatch) {
          const urlTitle = decodeURIComponent(urlMatch[1])
            .replace(/-/g, ' ')
            .replace(/\b\w/g, l => l.toUpperCase()); // Title case
          if (urlTitle.length > 2) {
            data.title = urlTitle;
            this.log('Extracted title from URL path', { title: data.title });
          }
        }
      }
    }

    // Try multiple selectors for venue
    const venueSelectors = [
      '[data-testid="venue-name"]',              // New SeatGeek format
      '.venue-name',                             // Legacy format
      '[data-testid*="venue"]',                  // Data testid variants
      '[class*="venue"]',                        // Generic venue class
      '.event-info .venue',                      // Event info section
      'h1 + div',                                // Often venue is in div after title
      'h1 ~ div',                                // Venue in sibling div
      '.event-details .venue',                   // Event details section
      '.location',                               // Location class
      '[class*="location"]'                      // Generic location class
    ];
    
    data.venue = this.extractTextFromSelectors(venueSelectors);
    
    // If venue not found or contains DOM artifacts, try extracting from page text patterns
    if (!data.venue || data.venue.includes('pmDetailsSec') || data.venue.includes('D') || 
        data.venue.includes('restrictions') || data.venue.includes('limitations') || 
        data.venue.includes('additional') || data.venue.includes('including') ||
        data.venue.length > 100 || data.venue.includes('venues and events')) {
      // Look for text patterns like "Morongo Casino Resort and Spa, Cabazon, CA"
      const bodyText = document.body.textContent || '';
      
      // More comprehensive venue pattern
      const venuePatterns = [
        /([A-Za-z\s&'.-]+(?:Casino|Resort|Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Venue|Amphitheater|Amphitheatre|Coliseum|Auditorium|Pavilion|Field)[A-Za-z\s&'.-]*(?:,\s*[A-Za-z\s]+,\s*[A-Z]{2})?)/i,
        /([A-Za-z\s&'.-]+,\s*[A-Za-z\s]+,\s*[A-Z]{2})/i  // Generic "Name, City, State" pattern
      ];
      
      for (const pattern of venuePatterns) {
        const match = bodyText.match(pattern);
        if (match) {
          let venue = match[1].trim();
          this.log('Raw venue match before cleaning', { rawVenue: venue });
          
          // Enhanced cleaning for common artifacts
          venue = venue.replace(/pmDetailsSec\s*/gi, ''); // Remove DOM artifacts (case insensitive)
          venue = venue.replace(/^[A-Z]\s+/, ''); // Remove single letter followed by space at start
          venue = venue.replace(/^D\s*/, ''); // Remove "D" at start specifically
          venue = venue.replace(/^[A-Z]{1,2}\s+/, ''); // Remove 1-2 capital letters followed by space at start
          venue = venue.replace(/^\w\s+/, ''); // Remove any single word character followed by space
          venue = venue.replace(/^ow\s*/i, ''); // Remove "ow" at start (from your example)
          venue = venue.replace(/^[a-z]{1,3}\s*/i, ''); // Remove 1-3 lowercase letters at start
          
          // Additional cleaning for common SeatGeek artifacts
          venue = venue.replace(/^[a-z]\s*/i, ''); // Remove single letter (any case) at start
          venue = venue.replace(/^[A-Z][a-z]*Sec\s*/i, ''); // Remove section-like prefixes
          venue = venue.replace(/^Details\s*/i, ''); // Remove "Details" prefix
          
          // Clean up any remaining artifacts at the beginning
          venue = venue.replace(/^[^A-Z]*([A-Z])/, '$1'); // Remove everything before the first capital letter
          
          // Trim again after cleaning
          venue = venue.trim();
          
          if (venue.length > 5) { // Make sure it's substantial
            data.venue = venue;
            this.log('Extracted venue from text pattern after cleaning', { 
              originalMatch: match[1], 
              cleanedVenue: venue 
            });
            break;
          }
        }
      }
    }

    // Try multiple selectors for event date
    const dateSelectors = [
      '[data-testid="event-date"]',              // New SeatGeek format
      '.event-date',                             // Legacy format
      '[data-testid*="date"]',                   // Data testid variants
      '.date-time',                              // Generic date class
      '.event-info .date'                        // Event info section
    ];
    
    data.date = this.extractTextFromSelectors(dateSelectors);
    
    // If date not found, try to extract from page text
    if (!data.date) {
      const bodyText = document.body.textContent || '';
      // Look for patterns like "Fri Jun 20 at 8:00pm" or "Sat Aug 23 at 8:00pm"
      const datePattern = /((?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+at\s+\d{1,2}:\d{2}(?:am|pm))/i;
      const match = bodyText.match(datePattern);
      if (match) {
        data.date = match[1].trim();
        this.log('Extracted date from text pattern', { date: data.date });
      }
    }
    
    this.log('Event info extracted', {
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
    
    this.log('Pricing info extracted', {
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
    this.log('Extracting checkout pricing...');
    
    // First, try to find the specific SeatGeek checkout format
    this.extractSeatGeekCheckoutPricing(data);
    
    // If that fails, try generic selectors
    if (!data.basePrice || !data.totalPrice) {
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
  }

  /**
   * Extract pricing specifically from SeatGeek checkout page format
   * @param {Object} data - Object to populate with extracted data
   */
  extractSeatGeekCheckoutPricing(data) {
    this.log('Extracting SeatGeek checkout pricing...');
    
    // Look for the specific pattern: "Tickets", "Fees", "Total"
    const bodyText = document.body.textContent || '';
    
    // Try to find quantity first (e.g., "x 2" or "2 tickets")
    let quantity = 1;
    
    // Enhanced quantity patterns with more variations
    const quantityPatterns = [
      /×\s*(\d+)/i,                              // "× 2" (multiplication symbol)
      /x\s*(\d+)/i,                              // "x 2"
      /(\d+)\s*×/i,                              // "2 ×"
      /(\d+)\s*x/i,                              // "2 x"
      /(\d+)\s*tickets?/i,                       // "2 tickets"
      /quantity[^\d]*(\d+)/i,                    // "quantity: 2"
      /\$\d+\.?\d*\s*x\s*(\d+)/i,               // "$270.00 x 2"
      /\$\d+\.?\d*\s*×\s*(\d+)/i                // "$270.00 × 2"
    ];
    
    // Also look in URL parameters (SeatGeek often has quantity in URL)
    const urlParams = new URLSearchParams(window.location.search);
    const urlQuantity = urlParams.get('quantity');
    if (urlQuantity && parseInt(urlQuantity) > 0) {
      quantity = parseInt(urlQuantity);
      this.log('Found quantity in URL parameters', { quantity, urlParams: Object.fromEntries(urlParams) });
    } else {
      // Search through text patterns
      for (const pattern of quantityPatterns) {
        const match = bodyText.match(pattern);
        if (match && parseInt(match[1]) > 0) {
          quantity = parseInt(match[1]);
          this.log('Found quantity in text with pattern', { 
            quantity, 
            pattern: pattern.toString(), 
            matchedText: match[0] 
          });
          break;
        }
      }
    }
    
    this.log('Final quantity determined', { quantity });
    
    // Try to find ticket price line (e.g., "Tickets $270.00 x 2" or just "$270.00")
    const ticketMatch = bodyText.match(/Tickets[^\d]*\$(\d+\.?\d*)/i);
    if (ticketMatch) {
      const ticketPrice = parseFloat(ticketMatch[1]);
      
      // Check if this appears to be per-ticket or total for all tickets
      // Look for quantity indicators near the price
      const ticketLineMatch = bodyText.match(/Tickets[^$]*\$(\d+\.?\d*)([^$]*x\s*(\d+))?/i);
      
      if (ticketLineMatch && ticketLineMatch[3]) {
        // Found explicit quantity with the ticket price (e.g., "$270.00 x 2")
        const lineQuantity = parseInt(ticketLineMatch[3]);
        data.basePrice = ticketPrice * lineQuantity;
        this.log('Found ticket price with explicit quantity', { 
          pricePerTicket: ticketPrice, 
          quantity: lineQuantity, 
          totalBasePrice: data.basePrice 
        });
      } else {
        // No explicit quantity with ticket price, assume it's per ticket and multiply by detected quantity
        data.basePrice = ticketPrice * quantity;
        this.log('Found ticket price per ticket, multiplying by quantity', { 
          pricePerTicket: ticketPrice, 
          quantity: quantity, 
          totalBasePrice: data.basePrice 
        });
      }
    }
    
    // Try to find fees line (e.g., "Fees $46.67 x 2")
    const feesMatch = bodyText.match(/Fees[^\d]*\$(\d+\.?\d*)/i);
    if (feesMatch) {
      const feesAmount = parseFloat(feesMatch[1]);
      
      // Similar logic for fees - check if per ticket or total
      const feesLineMatch = bodyText.match(/Fees[^$]*\$(\d+\.?\d*)([^$]*x\s*(\d+))?/i);
      
      if (feesLineMatch && feesLineMatch[3]) {
        // Found explicit quantity with fees
        const lineQuantity = parseInt(feesLineMatch[3]);
        data.fees = feesAmount * lineQuantity;
        this.log('Found fees with explicit quantity', { 
          feesPerTicket: feesAmount, 
          quantity: lineQuantity, 
          totalFees: data.fees 
        });
      } else {
        // Assume fees are per ticket and multiply by quantity
        data.fees = feesAmount * quantity;
        this.log('Found fees per ticket, multiplying by quantity', { 
          feesPerTicket: feesAmount, 
          quantity: quantity, 
          totalFees: data.fees 
        });
      }
    }
    
    // Try to find total line (e.g., "Total $633.34") - this should already be the final total
    const totalMatch = bodyText.match(/Total[^\d]*\$(\d+\.?\d*)/i);
    if (totalMatch) {
      data.totalPrice = parseFloat(totalMatch[1]);
      this.log('Found total price from text pattern', { totalPrice: data.totalPrice });
    }
    
    // If we have base price and fees but no total, calculate it
    if (data.basePrice && data.fees && !data.totalPrice) {
      data.totalPrice = data.basePrice + data.fees;
      this.log('Calculated total price from base + fees', { 
        basePrice: data.basePrice, 
        fees: data.fees, 
        totalPrice: data.totalPrice 
      });
    }
    
    // If we have total and base but no fees, calculate fees
    if (data.totalPrice && data.basePrice && !data.fees) {
      data.fees = data.totalPrice - data.basePrice;
      this.log('Calculated fees from total - base', { 
        totalPrice: data.totalPrice, 
        basePrice: data.basePrice, 
        fees: data.fees 
      });
    }
  }

  /**
   * Extract pricing from ticket listing pages
   * @param {Object} data - Object to populate with extracted data
   */
  extractListingPricing(data) {
    // Look for pricing in ticket listings and checkout pages
    const priceSelectors = [
      // SeatGeek checkout page selectors
      '.total-price',                            // Total price in checkout
      '[class*="total"] [class*="price"]',       // Total price variations
      '.price-summary .total',                   // Price summary total
      '.checkout-total',                         // Checkout total
      '.final-price',                            // Final price
      
      // General ticket listing selectors
      '.ticket-price .price',                    // Ticket price class
      '[data-testid*="price"] .amount',          // Price with data testid
      '.listing-price',                          // Listing price
      '[class*="price"]:not([class*="old"])',    // Generic price (not old price)
      
      // Fallback selectors for any price
      'span',                                    // Any span (will check content)
      'div'                                      // Any div (will check content)
    ];

    // For listings, we might only have one price visible
    const extractedPrice = this.extractPriceFromSelectors(priceSelectors);
    
    if (extractedPrice && !data.totalPrice) {
      // Assume this is the total price
      data.totalPrice = extractedPrice;
      this.log('Found total price in listing/checkout', { totalPrice: extractedPrice });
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
        // For generic selectors like 'span' or 'div', search through all elements
        if (selector === 'span' || selector === 'div') {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            if (element && element.textContent && element.textContent.includes('$')) {
              const price = this.parsePrice(element.textContent);
              if (price > 0) {
                this.log('Found price in generic element', { selector, text: element.textContent, price });
                return price;
              }
            }
          }
        } else {
          // For specific selectors, use single element
          const element = document.querySelector(selector);
          if (element && element.textContent) {
            const price = this.parsePrice(element.textContent);
            if (price > 0) {
              this.log('Found price with selector', { selector, text: element.textContent, price });
              return price;
            }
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
    
    // Remove currency symbols, commas, and extra whitespace but preserve decimal points
    const cleanText = priceText.replace(/[$,\s]/g, '');
    
    // Extract number (handles formats like "142.50", "142", ".50", "421", "460")
    const match = cleanText.match(/(\d+\.?\d*)/);
    
    if (match) {
      let price = parseFloat(match[1]);
      
      // Debug logging to help identify price parsing issues
      this.log('Price parsing', { 
        originalText: priceText, 
        cleanText: cleanText, 
        extractedNumber: match[1], 
        parsedPrice: price 
      });
      
      // Fix for SeatGeek: If we extracted a number like 421 or 460 from text like "$421 each incl. fees"
      // and it doesn't have a decimal point, it's likely the full dollar amount
      if (price >= 100 && !match[1].includes('.')) {
        this.log('Large whole number detected, treating as full dollar amount', { price });
        return price;
      }
      
      // If we have a small number with decimal (like 4.21), it might be incorrectly parsed
      // Check if original text suggests it should be larger
      if (price < 10 && priceText.includes('$') && cleanText.length >= 3) {
        // Try to reconstruct the price - might be missing digits
        const digitMatch = priceText.match(/\$(\d+)/);
        if (digitMatch) {
          const reconstructed = parseFloat(digitMatch[1]);
          if (reconstructed >= 100) {
            this.log('Reconstructed price from dollar sign match', { 
              original: price, 
              reconstructed: reconstructed 
            });
            return reconstructed;
          }
        }
      }
      
      return price;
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

  /**
   * Convert extracted data to EventModel format
   * @param {Object} data - Raw extracted data
   * @returns {Object} Data in EventModel format
   */
  convertToEventModelFormat(data) {
    let basePrice = data.basePrice || 0;
    let totalPrice = data.totalPrice || 0;
    
    // If we only have total price, estimate base price (assume ~15% fees)
    if (totalPrice > 0 && basePrice === 0) {
      basePrice = Math.round(totalPrice * 0.85 * 100) / 100; // Round to 2 decimal places
      this.log('Estimated base price from total price', { totalPrice, estimatedBasePrice: basePrice });
    }
    
    // If we only have base price, estimate total price (add ~15% fees)
    if (basePrice > 0 && totalPrice === 0) {
      totalPrice = Math.round(basePrice * 1.15 * 100) / 100; // Round to 2 decimal places
      this.log('Estimated total price from base price', { basePrice, estimatedTotalPrice: totalPrice });
    }
    
    return {
      eventTitle: data.title || 'Unknown Event',
      venue: data.venue || 'Unknown Venue',
      eventDate: data.date || null,
      eventUrl: data.url || window.location.href,
      sourcePlatform: 'SeatGeek',
      basePrice: basePrice,
      totalPrice: totalPrice,
      section: data.section || null,
      row: data.row || null,
      seats: data.seats || null,
      extractedAt: data.extractedAt || new Date().toISOString()
    };
  }
} 