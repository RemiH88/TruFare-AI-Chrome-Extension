/**
 * PatternTicketStrategy.js - URL Pattern-based Ticket Extraction Strategy
 * 
 * This strategy extracts ticket information from URL patterns and parameters,
 * particularly useful for platforms like SeatGeek where URLs contain structured
 * event and pricing information.
 * 
 * Extends ExtractionStrategy to provide consistent plugin interface.
 */

import { ExtractionStrategy } from './ExtractionStrategy.js';

export class PatternTicketStrategy extends ExtractionStrategy {
  constructor() {
    super('PatternTicketStrategy', 70); // Higher priority than DOM strategies
    this.supportedPlatforms = ['SeatGeek', 'Ticketmaster', 'StubHub'];
    this.log('Initialized for URL pattern extraction');
  }

  /**
   * Check if this strategy can handle the current page/context
   * @param {Object} context - Current page context (URL, DOM, etc.)
   * @returns {boolean} True if strategy can handle this context
   */
  canHandle(context) {
    const url = window.location.href;
    const hostname = window.location.hostname;
    
    // Check if URL contains structured information we can extract
    const hasStructuredUrl = this.hasStructuredUrl(url, hostname);
    
    this.log('Can handle check', { 
      url, 
      hostname, 
      hasStructuredUrl 
    });
    
    return hasStructuredUrl;
  }

  /**
   * Extract ticket data from URL patterns and page context
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    this.log('Starting pattern extraction', window.location.href);

    try {
      const url = window.location.href;
      const hostname = window.location.hostname;
      const urlParams = new URLSearchParams(window.location.search);
      
      let extractedData = null;

      // Try platform-specific extraction
      if (hostname.includes('seatgeek.com')) {
        extractedData = this.extractSeatGeekPattern(url, urlParams);
      } else if (hostname.includes('ticketmaster.com')) {
        extractedData = this.extractTicketmasterPattern(url, urlParams);
      } else if (hostname.includes('stubhub.com')) {
        extractedData = this.extractStubHubPattern(url, urlParams);
      }

      if (!extractedData) {
        this.log('No pattern extraction possible for this URL');
        return null;
      }

      // Enhance with DOM data if available
      this.enhanceWithDomData(extractedData);

      this.log('Pattern extraction successful', extractedData);
      return extractedData;

    } catch (error) {
      this.logError('Pattern extraction error', { error: error.message, stack: error.stack });
      return null;
    }
  }

  /**
   * Check if URL has structured information we can extract
   * @param {string} url - Full URL
   * @param {string} hostname - Hostname
   * @returns {boolean} True if URL has extractable patterns
   */
  hasStructuredUrl(url, hostname) {
    // SeatGeek patterns
    if (hostname.includes('seatgeek.com')) {
      return url.includes('/events/') || 
             url.includes('/performers/') || 
             url.includes('/venues/') ||
             url.includes('/checkout');
    }

    // Ticketmaster patterns
    if (hostname.includes('ticketmaster.com')) {
      return url.includes('/event/') || 
             url.includes('/artist/') || 
             url.includes('/venue/');
    }

    // StubHub patterns
    if (hostname.includes('stubhub.com')) {
      return url.includes('/event/') || 
             url.includes('/performer/') || 
             url.includes('/venue/');
    }

    return false;
  }

  /**
   * Extract data from SeatGeek URL patterns
   * @param {string} url - Full URL
   * @param {URLSearchParams} urlParams - URL parameters
   * @returns {Object|null} Extracted data or null
   */
  extractSeatGeekPattern(url, urlParams) {
    this.log('Extracting SeatGeek pattern');

    const data = {
      sourcePlatform: 'SeatGeek',
      eventUrl: url,
      extractedAt: new Date().toISOString()
    };

    // Extract event ID from URL
    const eventIdMatch = url.match(/\/events\/(\d+)/);
    if (eventIdMatch) {
      data.eventId = eventIdMatch[1];
    }

    // Extract performer/event info from URL path
    const pathMatch = url.match(/\/events\/[^\/]+\/([^\/]+)/);
    if (pathMatch) {
      data.eventTitle = this.urlDecodeAndFormat(pathMatch[1]);
    }

    // Extract venue from URL if present
    const venueMatch = url.match(/\/venues\/[^\/]+\/([^\/]+)/);
    if (venueMatch) {
      data.venue = this.urlDecodeAndFormat(venueMatch[1]);
    }

    // Extract pricing from URL parameters (if available)
    if (urlParams.has('price')) {
      data.totalPrice = parseFloat(urlParams.get('price'));
    }

    if (urlParams.has('base_price')) {
      data.basePrice = parseFloat(urlParams.get('base_price'));
    }

    // Extract section/row/seat info from URL parameters
    if (urlParams.has('section')) {
      data.section = urlParams.get('section');
    }

    if (urlParams.has('row')) {
      data.row = urlParams.get('row');
    }

    if (urlParams.has('seats')) {
      data.seats = urlParams.get('seats');
    }

    return Object.keys(data).length > 3 ? data : null; // Must have more than just basic fields
  }

  /**
   * Extract data from Ticketmaster URL patterns
   * @param {string} url - Full URL
   * @param {URLSearchParams} urlParams - URL parameters
   * @returns {Object|null} Extracted data or null
   */
  extractTicketmasterPattern(url, urlParams) {
    this.log('Extracting Ticketmaster pattern');

    const data = {
      sourcePlatform: 'Ticketmaster',
      eventUrl: url,
      extractedAt: new Date().toISOString()
    };

    // Extract event ID from URL
    const eventIdMatch = url.match(/\/event\/([A-Z0-9]+)/);
    if (eventIdMatch) {
      data.eventId = eventIdMatch[1];
    }

    // Extract event name from URL path
    const pathParts = url.split('/');
    const eventIndex = pathParts.findIndex(part => part === 'event');
    if (eventIndex >= 0 && pathParts[eventIndex + 2]) {
      data.eventTitle = this.urlDecodeAndFormat(pathParts[eventIndex + 2]);
    }

    // Extract pricing from URL parameters
    if (urlParams.has('price')) {
      data.totalPrice = parseFloat(urlParams.get('price'));
    }

    return Object.keys(data).length > 3 ? data : null;
  }

  /**
   * Extract data from StubHub URL patterns
   * @param {string} url - Full URL
   * @param {URLSearchParams} urlParams - URL parameters
   * @returns {Object|null} Extracted data or null
   */
  extractStubHubPattern(url, urlParams) {
    this.log('Extracting StubHub pattern');

    const data = {
      sourcePlatform: 'StubHub',
      eventUrl: url,
      extractedAt: new Date().toISOString()
    };

    // Extract event ID from URL
    const eventIdMatch = url.match(/\/event\/(\d+)/);
    if (eventIdMatch) {
      data.eventId = eventIdMatch[1];
    }

    // Extract event name from URL path
    const pathMatch = url.match(/\/event\/\d+\/([^\/\?]+)/);
    if (pathMatch) {
      data.eventTitle = this.urlDecodeAndFormat(pathMatch[1]);
    }

    return Object.keys(data).length > 3 ? data : null;
  }

  /**
   * Enhance extracted data with DOM information
   * @param {Object} data - Data to enhance
   */
  enhanceWithDomData(data) {
    this.log('Enhancing with DOM data');

    // Try to get event title from page if not extracted from URL
    if (!data.eventTitle) {
      const titleSelectors = [
        'h1[data-testid="event-title"]',
        'h1.event-title',
        'h1[class*="title"]',
        'h1'
      ];
      
      for (const selector of titleSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent.trim()) {
            data.eventTitle = element.textContent.trim();
            break;
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    }

    // Try to get venue from page if not extracted from URL
    if (!data.venue) {
      const venueSelectors = [
        '[data-testid="venue-name"]',
        '.venue-name',
        '[data-testid*="venue"]',
        '[class*="venue"]'
      ];
      
      for (const selector of venueSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent.trim()) {
            data.venue = element.textContent.trim();
            break;
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    }

    // Try to get pricing from page if not extracted from URL
    if (!data.totalPrice || !data.basePrice) {
      this.extractPricingFromDom(data);
    }

    // Try to get date from page
    if (!data.eventDate) {
      const dateSelectors = [
        '[data-testid="event-date"]',
        '.event-date',
        '[data-testid*="date"]',
        '.date-time'
      ];
      
      for (const selector of dateSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent.trim()) {
            data.eventDate = element.textContent.trim();
            break;
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    }
  }

  /**
   * Extract pricing information from DOM
   * @param {Object} data - Data to enhance with pricing
   */
  extractPricingFromDom(data) {
    // Look for total price
    if (!data.totalPrice) {
      const totalPriceSelectors = [
        '[data-testid="total-price"] .price',
        '[data-testid*="total"]',
        '.total .price',
        '.checkout-summary .total .price'
      ];
      
      for (const selector of totalPriceSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent) {
            const price = this.parsePrice(element.textContent);
            if (price > 0) {
              data.totalPrice = price;
              break;
            }
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    }

    // Look for base price
    if (!data.basePrice) {
      const basePriceSelectors = [
        '[data-testid="base-price"] .price',
        '[data-testid*="ticket-price"]',
        '.base-price .amount',
        '.ticket-price .price'
      ];
      
      for (const selector of basePriceSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent) {
            const price = this.parsePrice(element.textContent);
            if (price > 0) {
              data.basePrice = price;
              break;
            }
          }
        } catch (error) {
          // Continue to next selector
        }
      }
    }

    // If we have total but not base, estimate base price
    if (data.totalPrice && !data.basePrice) {
      data.basePrice = Math.round(data.totalPrice * 0.85); // Assume ~15% fees
    }
  }

  /**
   * URL decode and format text for display
   * @param {string} text - URL encoded text
   * @returns {string} Formatted text
   */
  urlDecodeAndFormat(text) {
    try {
      // URL decode
      let decoded = decodeURIComponent(text);
      
      // Replace hyphens and underscores with spaces
      decoded = decoded.replace(/[-_]/g, ' ');
      
      // Capitalize words
      decoded = decoded.replace(/\b\w+/g, word => 
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
      );
      
      return decoded.trim();
    } catch (error) {
      // If decoding fails, just format the original text
      return text.replace(/[-_]/g, ' ').trim();
    }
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
} 