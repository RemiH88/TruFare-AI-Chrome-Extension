/**
 * ticketmasterClient.js - Ticketmaster API Client
 * 
 * Handles all interactions with the Ticketmaster Discovery API including:
 * - Event search and details
 * - Venue information
 * - Attraction data
 * - Rate limiting and error handling
 * - Data formatting for EventModel compatibility
 */

const https = require('https');
const { URL } = require('url');

class TicketmasterClient {
  constructor() {
    this.baseUrl = 'https://app.ticketmaster.com/discovery/v2';
    this.consumerKey = process.env.TICKETMASTER_CONSUMER_KEY;
    this.consumerSecret = process.env.TICKETMASTER_CONSUMER_SECRET;
    this.rateLimit = {
      requestsPerDay: 5000,
      requestsPerMinute: 100,
      dailyCount: 0,
      minuteCount: 0,
      dailyResetTime: this.getNextDayReset(),
      minuteResetTime: Date.now() + (60 * 1000) // 1 minute from now
    };

    if (!this.consumerKey) {
      console.warn('TicketmasterClient: Missing API credentials. Set TICKETMASTER_CONSUMER_KEY environment variable.');
    }

    console.log('TicketmasterClient: Initialized with rate limits', {
      daily: this.rateLimit.requestsPerDay,
      perMinute: this.rateLimit.requestsPerMinute
    });
  }

  /**
   * Get next day reset time (midnight UTC)
   * @returns {number} Timestamp for next day reset
   */
  getNextDayReset() {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    tomorrow.setUTCHours(0, 0, 0, 0);
    return tomorrow.getTime();
  }

  /**
   * Check if we're within rate limits
   * @returns {boolean} True if we can make requests
   */
  canMakeRequest() {
    const now = Date.now();
    
    // Reset daily counter if day has passed
    if (now > this.rateLimit.dailyResetTime) {
      this.rateLimit.dailyCount = 0;
      this.rateLimit.dailyResetTime = this.getNextDayReset();
    }

    // Reset minute counter if minute has passed
    if (now > this.rateLimit.minuteResetTime) {
      this.rateLimit.minuteCount = 0;
      this.rateLimit.minuteResetTime = now + (60 * 1000);
    }

    return this.rateLimit.dailyCount < this.rateLimit.requestsPerDay &&
           this.rateLimit.minuteCount < this.rateLimit.requestsPerMinute;
  }

  /**
   * Make authenticated request to Ticketmaster API
   * @param {string} endpoint - API endpoint (without base URL)
   * @param {Object} params - Query parameters
   * @returns {Promise<Object>} API response data
   */
  async makeRequest(endpoint, params = {}) {
    if (!this.canMakeRequest()) {
      throw new Error('Ticketmaster API rate limit exceeded. Try again later.');
    }

    if (!this.consumerKey) {
      throw new Error('Ticketmaster API credentials not configured');
    }

    // Add authentication parameter
    params.apikey = this.consumerKey;

    const url = new URL(endpoint, this.baseUrl);
    Object.keys(params).forEach(key => {
      if (params[key] !== null && params[key] !== undefined) {
        url.searchParams.append(key, params[key]);
      }
    });

    console.log('TicketmasterClient: Making request to', url.pathname + url.search);

    return new Promise((resolve, reject) => {
      const request = https.get(url.toString(), (response) => {
        let data = '';

        response.on('data', (chunk) => {
          data += chunk;
        });

        response.on('end', () => {
          this.rateLimit.dailyCount++;
          this.rateLimit.minuteCount++;
          
          try {
            const jsonData = JSON.parse(data);
            
            if (response.statusCode >= 200 && response.statusCode < 300) {
              console.log('TicketmasterClient: Request successful', {
                endpoint,
                statusCode: response.statusCode,
                remainingDaily: this.rateLimit.requestsPerDay - this.rateLimit.dailyCount,
                remainingMinute: this.rateLimit.requestsPerMinute - this.rateLimit.minuteCount
              });
              resolve(jsonData);
            } else {
              console.error('TicketmasterClient: API error', {
                statusCode: response.statusCode,
                error: jsonData
              });
              reject(new Error(`Ticketmaster API error: ${response.statusCode} - ${jsonData.fault?.faultstring || 'Unknown error'}`));
            }
          } catch (parseError) {
            console.error('TicketmasterClient: Failed to parse response', parseError);
            reject(new Error('Failed to parse Ticketmaster API response'));
          }
        });
      });

      request.on('error', (error) => {
        console.error('TicketmasterClient: Request failed', error);
        reject(new Error(`Ticketmaster API request failed: ${error.message}`));
      });

      request.setTimeout(10000, () => {
        request.destroy();
        reject(new Error('Ticketmaster API request timeout'));
      });
    });
  }

  /**
   * Search for events by query
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Array of events
   */
  async searchEvents(query, options = {}) {
    const params = {
      keyword: query,
      size: options.limit || 20,
      page: options.page || 0,
      sort: options.sort || 'relevance,desc'
    };

    // Add optional filters
    if (options.city) params.city = options.city;
    if (options.stateCode) params.stateCode = options.stateCode;
    if (options.countryCode) params.countryCode = options.countryCode;
    if (options.venueId) params.venueId = options.venueId;
    if (options.attractionId) params.attractionId = options.attractionId;
    if (options.startDateTime) params.startDateTime = options.startDateTime;
    if (options.endDateTime) params.endDateTime = options.endDateTime;
    if (options.classificationName) params.classificationName = options.classificationName;
    if (options.radius && options.latlong) {
      params.radius = options.radius;
      params.latlong = options.latlong; // format: "lat,long"
    }

    try {
      const response = await this.makeRequest('/events.json', params);
      return response._embedded?.events || [];
    } catch (error) {
      console.error('TicketmasterClient: Event search failed', error);
      throw error;
    }
  }

  /**
   * Get event details by ID
   * @param {string} eventId - Ticketmaster event ID
   * @returns {Promise<Object>} Event details
   */
  async getEvent(eventId) {
    try {
      const response = await this.makeRequest(`/events/${eventId}.json`);
      return response;
    } catch (error) {
      console.error('TicketmasterClient: Get event failed', error);
      throw error;
    }
  }

  /**
   * Get venue details by ID
   * @param {string} venueId - Ticketmaster venue ID
   * @returns {Promise<Object>} Venue details
   */
  async getVenue(venueId) {
    try {
      const response = await this.makeRequest(`/venues/${venueId}.json`);
      return response;
    } catch (error) {
      console.error('TicketmasterClient: Get venue failed', error);
      throw error;
    }
  }

  /**
   * Get attraction details by ID
   * @param {string} attractionId - Ticketmaster attraction ID
   * @returns {Promise<Object>} Attraction details
   */
  async getAttraction(attractionId) {
    try {
      const response = await this.makeRequest(`/attractions/${attractionId}.json`);
      return response;
    } catch (error) {
      console.error('TicketmasterClient: Get attraction failed', error);
      throw error;
    }
  }

  /**
   * Extract event information from URL
   * @param {string} url - Ticketmaster URL
   * @returns {Promise<Object|null>} Extracted event data or null
   */
  async extractFromUrl(url) {
    try {
      // Extract event ID from URL
      const eventIdMatch = url.match(/\/event\/([A-Z0-9]+)/);
      if (!eventIdMatch) {
        console.log('TicketmasterClient: No event ID found in URL', url);
        return null;
      }

      const eventId = eventIdMatch[1];
      console.log('TicketmasterClient: Extracting event', eventId, 'from URL');

      const event = await this.getEvent(eventId);
      return this.formatEventForExtraction(event, url);

    } catch (error) {
      console.error('TicketmasterClient: URL extraction failed', error);
      return null;
    }
  }

  /**
   * Format Ticketmaster event data for EventModel compatibility
   * @param {Object} event - Ticketmaster event object
   * @param {string} originalUrl - Original URL for reference
   * @returns {Object} Formatted event data
   */
  formatEventForExtraction(event, originalUrl = null) {
    const formatted = {
      eventTitle: event.name || 'Unknown Event',
      venue: event._embedded?.venues?.[0]?.name || 'Unknown Venue',
      eventDate: event.dates?.start?.dateTime || event.dates?.start?.localDate || null,
      eventUrl: originalUrl || event.url || `https://www.ticketmaster.com/event/${event.id}`,
      sourcePlatform: 'Ticketmaster',
      extractedAt: new Date().toISOString(),
      
      // Ticketmaster specific data
      ticketmasterId: event.id,
      ticketmasterData: {
        type: event.type,
        locale: event.locale,
        status: event.dates?.status?.code,
        timezone: event.dates?.timezone,
        venue: event._embedded?.venues?.[0] ? {
          id: event._embedded.venues[0].id,
          name: event._embedded.venues[0].name,
          city: event._embedded.venues[0].city?.name,
          state: event._embedded.venues[0].state?.name,
          country: event._embedded.venues[0].country?.name,
          address: event._embedded.venues[0].address?.line1
        } : null,
        attractions: event._embedded?.attractions?.map(a => ({
          id: a.id,
          name: a.name,
          type: a.type,
          genre: a.classifications?.[0]?.genre?.name,
          segment: a.classifications?.[0]?.segment?.name
        })) || [],
        classifications: event.classifications?.map(c => ({
          primary: c.primary,
          segment: c.segment?.name,
          genre: c.genre?.name,
          subGenre: c.subGenre?.name
        })) || []
      }
    };

    // Extract pricing if available
    if (event.priceRanges && event.priceRanges.length > 0) {
      const priceRange = event.priceRanges[0];
      if (priceRange.min) {
        formatted.basePrice = priceRange.min;
      }
      if (priceRange.max) {
        formatted.maxPrice = priceRange.max;
      }
      // Estimate total price with fees (Ticketmaster typically adds 15-25%)
      if (formatted.basePrice && !formatted.totalPrice) {
        formatted.totalPrice = Math.round(formatted.basePrice * 1.20); // Estimate 20% fees
      }
    }

    // Extract sales information
    if (event.sales) {
      formatted.ticketmasterData.sales = {
        public: event.sales.public,
        presales: event.sales.presales
      };
    }

    console.log('TicketmasterClient: Formatted event data', {
      title: formatted.eventTitle,
      venue: formatted.venue,
      basePrice: formatted.basePrice,
      totalPrice: formatted.totalPrice
    });

    return formatted;
  }

  /**
   * Search for events similar to extracted data
   * @param {Object} extractedData - Data extracted from page
   * @returns {Promise<Array>} Similar events
   */
  async findSimilarEvents(extractedData) {
    if (!extractedData.eventTitle) {
      throw new Error('Event title required for similarity search');
    }

    const searchOptions = {
      limit: 10
    };

    // Add location filter if venue information is available
    if (extractedData.venue) {
      // Try to extract city from venue name
      const cityMatch = extractedData.venue.match(/,\s*([^,]+)$/);
      if (cityMatch) {
        searchOptions.city = cityMatch[1].trim();
      }
    }

    try {
      const events = await this.searchEvents(extractedData.eventTitle, searchOptions);
      
      // Filter and score events by similarity
      const similarEvents = events
        .filter(event => {
          // Basic title similarity
          const titleSimilarity = this.calculateStringSimilarity(
            extractedData.eventTitle.toLowerCase(),
            event.name.toLowerCase()
          );
          return titleSimilarity > 0.6; // 60% similarity threshold
        })
        .map(event => ({
          ...this.formatEventForExtraction(event),
          similarity: this.calculateEventSimilarity(extractedData, event)
        }))
        .sort((a, b) => b.similarity - a.similarity);

      console.log('TicketmasterClient: Found', similarEvents.length, 'similar events');
      return similarEvents;

    } catch (error) {
      console.error('TicketmasterClient: Similar events search failed', error);
      throw error;
    }
  }

  /**
   * Calculate string similarity using simple algorithm
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Similarity score (0-1)
   */
  calculateStringSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;
    
    if (longer.length === 0) return 1.0;
    
    const editDistance = this.levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  /**
   * Calculate Levenshtein distance between two strings
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Edit distance
   */
  levenshteinDistance(str1, str2) {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  /**
   * Calculate overall event similarity
   * @param {Object} extracted - Extracted event data
   * @param {Object} apiEvent - Ticketmaster API event
   * @returns {number} Similarity score (0-1)
   */
  calculateEventSimilarity(extracted, apiEvent) {
    let score = 0;
    let factors = 0;

    // Title similarity (most important)
    if (extracted.eventTitle && apiEvent.name) {
      score += this.calculateStringSimilarity(
        extracted.eventTitle.toLowerCase(),
        apiEvent.name.toLowerCase()
      ) * 0.5;
      factors += 0.5;
    }

    // Venue similarity
    if (extracted.venue && apiEvent._embedded?.venues?.[0]?.name) {
      score += this.calculateStringSimilarity(
        extracted.venue.toLowerCase(),
        apiEvent._embedded.venues[0].name.toLowerCase()
      ) * 0.3;
      factors += 0.3;
    }

    // Date similarity (if available)
    if (extracted.eventDate && apiEvent.dates?.start?.dateTime) {
      const extractedDate = new Date(extracted.eventDate);
      const apiDate = new Date(apiEvent.dates.start.dateTime);
      const daysDiff = Math.abs(extractedDate - apiDate) / (1000 * 60 * 60 * 24);
      
      if (daysDiff <= 1) {
        score += 0.2;
      } else if (daysDiff <= 7) {
        score += 0.1;
      }
      factors += 0.2;
    }

    return factors > 0 ? score / factors : 0;
  }

  /**
   * Get API client status and statistics
   * @returns {Object} Client status
   */
  getStatus() {
    return {
      configured: !!this.consumerKey,
      rateLimit: {
        daily: {
          limit: this.rateLimit.requestsPerDay,
          used: this.rateLimit.dailyCount,
          remaining: this.rateLimit.requestsPerDay - this.rateLimit.dailyCount,
          resetIn: Math.max(0, this.rateLimit.dailyResetTime - Date.now())
        },
        minute: {
          limit: this.rateLimit.requestsPerMinute,
          used: this.rateLimit.minuteCount,
          remaining: this.rateLimit.requestsPerMinute - this.rateLimit.minuteCount,
          resetIn: Math.max(0, this.rateLimit.minuteResetTime - Date.now())
        }
      }
    };
  }
}

module.exports = TicketmasterClient; 