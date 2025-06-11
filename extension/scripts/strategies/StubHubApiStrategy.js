/**
 * StubHubApiStrategy.js - StubHub Catalog API Extraction Strategy
 * 
 * Uses the StubHub Catalog API to extract accurate event data from StubHub URLs.
 * Provides high-reliability extraction with official API endpoints.
 * 
 * Priority: 80 (High - Official API)
 * Platform: StubHub (www.stubhub.com, www.stubhub.ca, etc.)
 * 
 * Features:
 * - Official StubHub Catalog API integration
 * - Real-time pricing data
 * - Event details and venue information
 * - Rate limiting and error handling
 * - EventModel format conversion
 */

import { ExtractionStrategy } from './ExtractionStrategy.js';
import { EventModel } from '../models/EventModel.js';

class StubHubApiStrategy extends ExtractionStrategy {
  constructor() {
    super('StubHub API Strategy', 80); // High priority for official API
    
    this.platformName = 'StubHub';
    this.baseApiUrl = '/api/extraction/stubhub';
    
    this.supportedDomains = [
      'www.stubhub.com',
      'stubhub.com',
      'www.stubhub.ca',
      'stubhub.ca',
      'www.stubhub.co.uk',
      'stubhub.co.uk'
    ];

    // Debug logging
    console.log('StubHubApiStrategy: Initialized with priority', this.priority);
  }

  /**
   * Check if this strategy can handle the current URL
   * @param {string} url - Current page URL
   * @returns {boolean} True if this strategy supports the URL
   */
  canHandle(url) {
    // 🚫 TEMPORARILY DISABLED: No StubHub API credentials available
    // Re-enable this strategy once STUBHUB_CONSUMER_KEY and STUBHUB_CONSUMER_SECRET are configured
    console.log('StubHubApiStrategy: Disabled - No API credentials configured');
    return false;
    
    /* ORIGINAL CODE - RE-ENABLE WHEN CREDENTIALS AVAILABLE:
    try {
      // Ensure url is a string
      const urlString = typeof url === 'string' ? url : String(url);
      
      // Handle both full URLs and relative URLs
      let urlObj;
      if (urlString.startsWith('http://') || urlString.startsWith('https://')) {
        urlObj = new URL(urlString);
      } else {
        // For relative URLs like those from checkout pages, use current window location
        urlObj = new URL(urlString, window.location.origin);
      }
      
      const domain = urlObj.hostname.toLowerCase();
      
      // Check for StubHub domains including checkout subdomain
      const isStubHubDomain = this.supportedDomains.some(supportedDomain => 
        domain === supportedDomain || domain.endsWith('.' + supportedDomain)
      ) || domain.includes('stubhub.com') || domain.includes('checkout.stubhub.com');

      if (isStubHubDomain) {
        console.log('StubHubApiStrategy: Can handle URL', urlString, 'on domain', domain);
        return true;
      }

      return false;
    } catch (error) {
      console.error('StubHubApiStrategy: URL parsing error for', url, '- Error:', error.message);
      // Don't let URL parsing errors completely disable the strategy
      // Check if the URL contains stubhub as a fallback
      const urlString = typeof url === 'string' ? url : String(url);
      if (urlString.toLowerCase().includes('stubhub')) {
        console.log('StubHubApiStrategy: Fallback detection - URL contains stubhub');
        return true;
      }
      return false;
    }
    */
  }

  /**
   * Extract event data using StubHub Catalog API
   * @param {string} url - StubHub URL to extract from
   * @returns {Promise<EventModel|null>} Extracted event data or null
   */
  async extract(url) {
    const startTime = performance.now();
    
    try {
      console.log('StubHubApiStrategy: Starting API extraction for', url);

      // Get authentication token from chrome storage
      const authStatus = await this.getAuthToken();
      if (!authStatus || !authStatus.accessToken) {
        throw new Error('Authentication required for StubHub API extraction');
      }

      // Make API request to backend
      const response = await fetch(this.baseApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authStatus.accessToken}`
        },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`StubHub API request failed: ${response.status} - ${errorData.error || 'Unknown error'}`);
      }

      const result = await response.json();
      
      if (!result.success || !result.data) {
        throw new Error('Invalid response from StubHub API');
      }

      // Convert API response to EventModel
      const eventModel = this.createEventModelFromApiData(result.data, url);
      
      if (!eventModel.isValid()) {
        console.warn('StubHubApiStrategy: Generated invalid EventModel', eventModel.getValidationErrors());
        return null;
      }

      const endTime = performance.now();
      console.log('StubHubApiStrategy: API extraction successful', {
        url,
        eventTitle: eventModel.eventTitle,
        basePrice: eventModel.basePriceFormatted,
        totalPrice: eventModel.totalPriceFormatted,
        extractionTime: `${(endTime - startTime).toFixed(2)}ms`,
        source: result.source
      });

      return eventModel;

    } catch (error) {
      const endTime = performance.now();
      console.error('StubHubApiStrategy: API extraction failed', {
        url,
        error: error.message,
        extractionTime: `${(endTime - startTime).toFixed(2)}ms`
      });
      return null;
    }
  }

  /**
   * Create EventModel from StubHub API response data
   * @param {Object} apiData - Raw API response data
   * @param {string} originalUrl - Original StubHub URL
   * @returns {EventModel} Formatted event model
   */
  createEventModelFromApiData(apiData, originalUrl) {
    // Extract data with safe property access
    const eventTitle = apiData.title || apiData.name || 'StubHub Event';
    const venue = this.formatVenue(apiData.venue_name, apiData.venue_city, apiData.venue_state);
    const eventDate = apiData.event_date || apiData.date_time_local || null;
    const eventUrl = originalUrl;
    
    // Price handling - StubHub API returns prices in dollars
    const basePrice = this.parsePrice(apiData.min_ticket_price || apiData.listing_price_min);
    const totalPrice = this.parsePrice(apiData.total_price || apiData.listing_price_max || basePrice);
    
    // Additional data
    const section = apiData.section || null;
    const row = apiData.row || null;
    const seatNumbers = apiData.seat_numbers ? apiData.seat_numbers.join(', ') : null;

    console.log('StubHubApiStrategy: Creating EventModel', {
      eventTitle,
      venue,
      basePrice,
      totalPrice,
      section,
      row
    });

    // Create EventModel with extracted data
    return new EventModel(
      eventTitle,
      venue,
      eventDate,
      eventUrl,
      'StubHub',
      basePrice,
      totalPrice,
      section,
      row,
      seatNumbers
    );
  }

  /**
   * Format venue information
   * @param {string} venueName - Venue name
   * @param {string} venueCity - Venue city
   * @param {string} venueState - Venue state
   * @returns {string} Formatted venue string
   */
  formatVenue(venueName, venueCity, venueState) {
    const parts = [venueName, venueCity, venueState].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Venue TBD';
  }

  /**
   * Parse price from various formats
   * @param {string|number} priceValue - Price value from API
   * @returns {number} Price in cents
   */
  parsePrice(priceValue) {
    if (typeof priceValue === 'number') {
      return Math.round(priceValue * 100); // Convert dollars to cents
    }
    
    if (typeof priceValue === 'string') {
      // Remove currency symbols and parse
      const numericValue = parseFloat(priceValue.replace(/[$,]/g, ''));
      return isNaN(numericValue) ? 0 : Math.round(numericValue * 100);
    }
    
    return 0;
  }

  /**
   * Get authentication token from chrome storage
   * @returns {Promise<Object|null>} Auth status object or null
   */
  async getAuthToken() {
    return new Promise((resolve) => {
      if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(['trufareAuthStatus'], (result) => {
          if (chrome.runtime.lastError) {
            console.error('StubHubApiStrategy: Storage access error', chrome.runtime.lastError);
            resolve(null);
          } else {
            resolve(result.trufareAuthStatus || null);
          }
        });
      } else {
        console.warn('StubHubApiStrategy: Chrome storage not available');
        resolve(null);
      }
    });
  }

  /**
   * Get strategy description
   * @returns {string} Human-readable description
   */
  getDescription() {
    return 'Official StubHub Catalog API extraction with real-time pricing data';
  }

  /**
   * Get supported features
   * @returns {Array<string>} List of supported features
   */
  getSupportedFeatures() {
    return [
      'Real-time pricing',
      'Event details',
      'Venue information',
      'Official API data',
      'High reliability',
      'Rate limiting'
    ];
  }
}

export { StubHubApiStrategy }; 