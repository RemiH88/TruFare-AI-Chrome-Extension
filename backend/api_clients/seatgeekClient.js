/**
 * seatgeekClient.js - SeatGeek API Client
 * 
 * Handles all interactions with the SeatGeek API including:
 * - Event search and details
 * - Venue information
 * - Performer data
 * - Rate limiting and error handling
 * - Data formatting for EventModel compatibility
 */

const https = require('https');
const { URL } = require('url');

class SeatGeekClient {
  constructor() {
    this.baseUrl = 'https://api.seatgeek.com/2';
    this.clientId = process.env.SEATGEEK_CLIENT_ID;
    this.clientSecret = process.env.SEATGEEK_CLIENT_SECRET;
    this.rateLimit = {
      requestsPerHour: 1000,
      requestCount: 0,
      resetTime: Date.now() + (60 * 60 * 1000) // 1 hour from now
    };

    if (!this.clientId || !this.clientSecret) {
      console.warn('SeatGeekClient: Missing API credentials. Set SEATGEEK_CLIENT_ID and SEATGEEK_CLIENT_SECRET environment variables.');
    }

    console.log('SeatGeekClient: Initialized with rate limit', this.rateLimit.requestsPerHour, 'requests/hour');
  }

  /**
   * Check if we're within rate limits
   * @returns {boolean} True if we can make requests
   */
  canMakeRequest() {
    const now = Date.now();
    
    // Reset counter if hour has passed
    if (now > this.rateLimit.resetTime) {
      this.rateLimit.requestCount = 0;
      this.rateLimit.resetTime = now + (60 * 60 * 1000);
    }

    return this.rateLimit.requestCount < this.rateLimit.requestsPerHour;
  }

  /**
   * Make authenticated request to SeatGeek API
   * @param {string} endpoint - API endpoint (without base URL)
   * @param {Object} params - Query parameters
   * @returns {Promise<Object>} API response data
   */
  async makeRequest(endpoint, params = {}) {
    if (!this.canMakeRequest()) {
      throw new Error('SeatGeek API rate limit exceeded. Try again later.');
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('SeatGeek API credentials not configured');
    }

    // Add authentication parameters
    params.client_id = this.clientId;
    params.client_secret = this.clientSecret;

    const url = new URL(endpoint, this.baseUrl);
    Object.keys(params).forEach(key => {
      if (params[key] !== null && params[key] !== undefined) {
        url.searchParams.append(key, params[key]);
      }
    });

    console.log('SeatGeekClient: Making request to', url.pathname + url.search);

    return new Promise((resolve, reject) => {
      const request = https.get(url.toString(), (response) => {
        let data = '';

        response.on('data', (chunk) => {
          data += chunk;
        });

        response.on('end', () => {
          this.rateLimit.requestCount++;
          
          try {
            const jsonData = JSON.parse(data);
            
            if (response.statusCode >= 200 && response.statusCode < 300) {
              console.log('SeatGeekClient: Request successful', {
                endpoint,
                statusCode: response.statusCode,
                remainingRequests: this.rateLimit.requestsPerHour - this.rateLimit.requestCount
              });
              resolve(jsonData);
            } else {
              console.error('SeatGeekClient: API error', {
                statusCode: response.statusCode,
                error: jsonData
              });
              reject(new Error(`SeatGeek API error: ${response.statusCode} - ${jsonData.message || 'Unknown error'}`));
            }
          } catch (parseError) {
            console.error('SeatGeekClient: Failed to parse response', parseError);
            reject(new Error('Failed to parse SeatGeek API response'));
          }
        });
      });

      request.on('error', (error) => {
        console.error('SeatGeekClient: Request failed', error);
        reject(new Error(`SeatGeek API request failed: ${error.message}`));
      });

      request.setTimeout(10000, () => {
        request.destroy();
        reject(new Error('SeatGeek API request timeout'));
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
      q: query,
      per_page: options.limit || 20,
      page: options.page || 1,
      sort: options.sort || 'score.desc'
    };

    // Add optional filters
    if (options.venue) params['venue.slug'] = options.venue;
    if (options.performer) params['performers.slug'] = options.performer;
    if (options.datetime_utc) params.datetime_utc = options.datetime_utc;
    if (options.range) params.range = options.range; // e.g., "10mi"
    if (options.lat && options.lon) {
      params.lat = options.lat;
      params.lon = options.lon;
    }

    try {
      const response = await this.makeRequest('/events', params);
      return response.events || [];
    } catch (error) {
      console.error('SeatGeekClient: Event search failed', error);
      throw error;
    }
  }

  /**
   * Get event details by ID
   * @param {string|number} eventId - SeatGeek event ID
   * @returns {Promise<Object>} Event details
   */
  async getEvent(eventId) {
    try {
      const response = await this.makeRequest(`/events/${eventId}`);
      return response;
    } catch (error) {
      console.error('SeatGeekClient: Get event failed', error);
      throw error;
    }
  }

  /**
   * Get venue details by ID
   * @param {string|number} venueId - SeatGeek venue ID
   * @returns {Promise<Object>} Venue details
   */
  async getVenue(venueId) {
    try {
      const response = await this.makeRequest(`/venues/${venueId}`);
      return response;
    } catch (error) {
      console.error('SeatGeekClient: Get venue failed', error);
      throw error;
    }
  }

  /**
   * Get performer details by ID
   * @param {string|number} performerId - SeatGeek performer ID
   * @returns {Promise<Object>} Performer details
   */
  async getPerformer(performerId) {
    try {
      const response = await this.makeRequest(`/performers/${performerId}`);
      return response;
    } catch (error) {
      console.error('SeatGeekClient: Get performer failed', error);
      throw error;
    }
  }

  /**
   * Extract event information from URL
   * @param {string} url - SeatGeek URL
   * @returns {Promise<Object|null>} Extracted event data or null
   */
  async extractFromUrl(url) {
    try {
      // Extract event ID from URL
      const eventIdMatch = url.match(/\/events\/(\d+)/);
      if (!eventIdMatch) {
        console.log('SeatGeekClient: No event ID found in URL', url);
        return null;
      }

      const eventId = eventIdMatch[1];
      console.log('SeatGeekClient: Extracting event', eventId, 'from URL');

      const event = await this.getEvent(eventId);
      return this.formatEventForExtraction(event, url);

    } catch (error) {
      console.error('SeatGeekClient: URL extraction failed', error);
      return null;
    }
  }

  /**
   * Format SeatGeek event data for EventModel compatibility
   * @param {Object} event - SeatGeek event object
   * @param {string} originalUrl - Original URL for reference
   * @returns {Object} Formatted event data
   */
  formatEventForExtraction(event, originalUrl = null) {
    const formatted = {
      eventTitle: event.title || event.short_title || 'Unknown Event',
      venue: event.venue?.name || 'Unknown Venue',
      eventDate: event.datetime_utc || event.datetime_local || null,
      eventUrl: originalUrl || event.url || `https://seatgeek.com/events/${event.id}`,
      sourcePlatform: 'SeatGeek',
      extractedAt: new Date().toISOString(),
      
      // SeatGeek specific data
      seatgeekId: event.id,
      seatgeekData: {
        type: event.type,
        popularity: event.popularity,
        score: event.score,
        venue: {
          id: event.venue?.id,
          name: event.venue?.name,
          city: event.venue?.city,
          state: event.venue?.state,
          country: event.venue?.country
        },
        performers: event.performers?.map(p => ({
          id: p.id,
          name: p.name,
          type: p.type,
          primary: p.primary
        })) || []
      }
    };

    // Extract pricing if available
    if (event.stats) {
      if (event.stats.lowest_price) {
        formatted.basePrice = event.stats.lowest_price;
      }
      if (event.stats.average_price) {
        formatted.averagePrice = event.stats.average_price;
      }
      if (event.stats.highest_price) {
        formatted.highestPrice = event.stats.highest_price;
      }
    }

    // If we don't have specific base/total prices, use lowest price as base
    if (!formatted.basePrice && !formatted.totalPrice && formatted.basePrice) {
      formatted.totalPrice = Math.round(formatted.basePrice * 1.15); // Estimate 15% fees
    }

    console.log('SeatGeekClient: Formatted event data', {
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

    // Add venue filter if available
    if (extractedData.venue) {
      // Try to find venue by name (this is approximate)
      searchOptions.venue = extractedData.venue.toLowerCase().replace(/\s+/g, '-');
    }

    try {
      const events = await this.searchEvents(extractedData.eventTitle, searchOptions);
      
      // Filter and score events by similarity
      const similarEvents = events
        .filter(event => {
          // Basic title similarity
          const titleSimilarity = this.calculateStringSimilarity(
            extractedData.eventTitle.toLowerCase(),
            event.title.toLowerCase()
          );
          return titleSimilarity > 0.6; // 60% similarity threshold
        })
        .map(event => ({
          ...this.formatEventForExtraction(event),
          similarity: this.calculateEventSimilarity(extractedData, event)
        }))
        .sort((a, b) => b.similarity - a.similarity);

      console.log('SeatGeekClient: Found', similarEvents.length, 'similar events');
      return similarEvents;

    } catch (error) {
      console.error('SeatGeekClient: Similar events search failed', error);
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
   * @param {Object} apiEvent - SeatGeek API event
   * @returns {number} Similarity score (0-1)
   */
  calculateEventSimilarity(extracted, apiEvent) {
    let score = 0;
    let factors = 0;

    // Title similarity (most important)
    if (extracted.eventTitle && apiEvent.title) {
      score += this.calculateStringSimilarity(
        extracted.eventTitle.toLowerCase(),
        apiEvent.title.toLowerCase()
      ) * 0.5;
      factors += 0.5;
    }

    // Venue similarity
    if (extracted.venue && apiEvent.venue?.name) {
      score += this.calculateStringSimilarity(
        extracted.venue.toLowerCase(),
        apiEvent.venue.name.toLowerCase()
      ) * 0.3;
      factors += 0.3;
    }

    // Date similarity (if available)
    if (extracted.eventDate && apiEvent.datetime_utc) {
      const extractedDate = new Date(extracted.eventDate);
      const apiDate = new Date(apiEvent.datetime_utc);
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
      configured: !!(this.clientId && this.clientSecret),
      rateLimit: {
        ...this.rateLimit,
        remaining: this.rateLimit.requestsPerHour - this.rateLimit.requestCount,
        resetIn: Math.max(0, this.rateLimit.resetTime - Date.now())
      }
    };
  }
}

module.exports = SeatGeekClient; 