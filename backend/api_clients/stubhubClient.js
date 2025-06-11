/**
 * stubhubClient.js - StubHub API Client
 * 
 * Handles all interactions with the StubHub Catalog API including:
 * - OAuth2 authentication
 * - Event search and details
 * - Venue information
 * - Ticket pricing data
 * - Rate limiting and error handling
 * - Data formatting for EventModel compatibility
 */

const https = require('https');
const { URL } = require('url');

class StubHubClient {
  constructor() {
    this.baseUrl = 'https://api.stubhub.net';
    this.sandboxUrl = 'https://sandbox.api.stubhub.net';
    this.authUrl = 'https://api.stubhub.com/login';
    
    // Use sandbox for development, production for live
    this.apiUrl = process.env.NODE_ENV === 'production' ? this.baseUrl : this.sandboxUrl;
    
    this.consumerKey = process.env.STUBHUB_CONSUMER_KEY;
    this.consumerSecret = process.env.STUBHUB_CONSUMER_SECRET;
    this.username = process.env.STUBHUB_USERNAME;
    this.password = process.env.STUBHUB_PASSWORD;
    
    this.accessToken = null;
    this.tokenExpiresAt = null;
    this.userGUID = null;
    
    this.rateLimit = {
      requestsPerHour: 1000,
      requestCount: 0,
      resetTime: Date.now() + (60 * 60 * 1000) // 1 hour from now
    };

    if (!this.consumerKey || !this.consumerSecret) {
      console.warn('StubHubClient: Missing API credentials. Set STUBHUB_CONSUMER_KEY and STUBHUB_CONSUMER_SECRET environment variables.');
    }

    console.log('StubHubClient: Initialized with API URL:', this.apiUrl);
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
   * Authenticate with StubHub OAuth2 API
   * @returns {Promise<string>} Access token
   */
  async authenticate() {
    if (this.accessToken && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }

    if (!this.consumerKey || !this.consumerSecret) {
      throw new Error('StubHub API credentials not configured');
    }

    console.log('StubHubClient: Authenticating with OAuth2...');

    // Create basic authorization token
    const basicAuth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');

    const postData = new URLSearchParams({
      grant_type: 'password',
      username: this.username || '',
      password: this.password || '',
      scope: 'PRODUCTION'
    }).toString();

    const options = {
      hostname: 'api.stubhub.com',
      port: 443,
      path: '/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${basicAuth}`,
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    return new Promise((resolve, reject) => {
      const request = https.request(options, (response) => {
        let data = '';

        response.on('data', (chunk) => {
          data += chunk;
        });

        response.on('end', () => {
          try {
            if (response.statusCode >= 200 && response.statusCode < 300) {
              const tokenResponse = JSON.parse(data);
              this.accessToken = tokenResponse.access_token;
              this.userGUID = response.headers['x-stubhub-user-guid'];
              
              // Token expires in 3600 seconds (1 hour) typically
              const expiresIn = tokenResponse.expires_in || 3600;
              this.tokenExpiresAt = Date.now() + (expiresIn * 1000);
              
              console.log('StubHubClient: Authentication successful', {
                tokenType: tokenResponse.token_type,
                expiresIn: expiresIn,
                scope: tokenResponse.scope
              });
              
              resolve(this.accessToken);
            } else {
              const errorData = data ? JSON.parse(data) : {};
              console.error('StubHubClient: Authentication failed', {
                statusCode: response.statusCode,
                error: errorData
              });
              reject(new Error(`StubHub authentication failed: ${response.statusCode} - ${errorData.error_description || 'Unknown error'}`));
            }
          } catch (parseError) {
            console.error('StubHubClient: Failed to parse auth response', parseError);
            reject(new Error('Failed to parse StubHub authentication response'));
          }
        });
      });

      request.on('error', (error) => {
        console.error('StubHubClient: Authentication request failed', error);
        reject(new Error(`StubHub authentication request failed: ${error.message}`));
      });

      request.setTimeout(10000, () => {
        request.destroy();
        reject(new Error('StubHub authentication timeout'));
      });

      request.write(postData);
      request.end();
    });
  }

  /**
   * Make authenticated request to StubHub API
   * @param {string} endpoint - API endpoint (without base URL)
   * @param {Object} params - Query parameters
   * @param {string} method - HTTP method (GET, POST, etc.)
   * @returns {Promise<Object>} API response data
   */
  async makeRequest(endpoint, params = {}, method = 'GET') {
    if (!this.canMakeRequest()) {
      throw new Error('StubHub API rate limit exceeded. Try again later.');
    }

    // Ensure we have a valid access token
    await this.authenticate();

    const url = new URL(endpoint, this.apiUrl);
    if (method === 'GET') {
      Object.keys(params).forEach(key => {
        if (params[key] !== null && params[key] !== undefined) {
          url.searchParams.append(key, params[key]);
        }
      });
    }

    console.log('StubHubClient: Making request to', url.pathname + url.search);

    const options = {
      hostname: url.hostname,
      port: 443,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Accept': 'application/hal+json',
        'Accept-Encoding': 'application/json'
      }
    };

    return new Promise((resolve, reject) => {
      const request = https.request(options, (response) => {
        let data = '';

        response.on('data', (chunk) => {
          data += chunk;
        });

        response.on('end', () => {
          this.rateLimit.requestCount++;
          
          try {
            const jsonData = JSON.parse(data);
            
            if (response.statusCode >= 200 && response.statusCode < 300) {
              console.log('StubHubClient: Request successful', {
                endpoint,
                statusCode: response.statusCode,
                remainingRequests: this.rateLimit.requestsPerHour - this.rateLimit.requestCount
              });
              resolve(jsonData);
            } else {
              console.error('StubHubClient: API error', {
                statusCode: response.statusCode,
                error: jsonData
              });
              reject(new Error(`StubHub API error: ${response.statusCode} - ${jsonData.message || 'Unknown error'}`));
            }
          } catch (parseError) {
            console.error('StubHubClient: Failed to parse response', parseError);
            reject(new Error('Failed to parse StubHub API response'));
          }
        });
      });

      request.on('error', (error) => {
        console.error('StubHubClient: Request failed', error);
        reject(new Error(`StubHub API request failed: ${error.message}`));
      });

      request.setTimeout(15000, () => {
        request.destroy();
        reject(new Error('StubHub API request timeout'));
      });

      request.end();
    });
  }

  /**
   * Search for events
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Array>} Array of events
   */
  async searchEvents(query, options = {}) {
    const params = {
      q: query,
      page: options.page || 1,
      page_size: options.limit || 20,
      sort: options.sort || 'resource_version'
    };

    // Add optional filters
    if (options.countryCode) params.country_code = options.countryCode;
    if (options.genreId) params.genre_id = options.genreId;
    if (options.latitude && options.longitude) {
      params.latitude = options.latitude;
      params.longitude = options.longitude;
      if (options.distance) params.max_distance_in_meters = options.distance;
    }

    try {
      const response = await this.makeRequest('/catalog/events/search', params);
      return response._embedded?.items || [];
    } catch (error) {
      console.error('StubHubClient: Event search failed', error);
      throw error;
    }
  }

  /**
   * List all events with pagination
   * @param {Object} options - List options
   * @returns {Promise<Array>} Array of events
   */
  async listEvents(options = {}) {
    const params = {
      page: options.page || 1,
      page_size: options.limit || 20,
      sort: options.sort || 'resource_version'
    };

    // Add optional filters
    if (options.countryCode) params.country_code = options.countryCode;
    if (options.genreId) params.genre_id = options.genreId;
    if (options.updatedSince) params.updated_since = options.updatedSince;

    try {
      const response = await this.makeRequest('/catalog/events', params);
      return response._embedded?.items || [];
    } catch (error) {
      console.error('StubHubClient: List events failed', error);
      throw error;
    }
  }

  /**
   * Get event details by ID
   * @param {string|number} eventId - StubHub event ID
   * @returns {Promise<Object>} Event details
   */
  async getEvent(eventId) {
    try {
      const response = await this.makeRequest(`/catalog/events/${eventId}`);
      return response;
    } catch (error) {
      console.error('StubHubClient: Get event failed', error);
      throw error;
    }
  }

  /**
   * Get venue details by ID
   * @param {string|number} venueId - StubHub venue ID
   * @returns {Promise<Object>} Venue details
   */
  async getVenue(venueId) {
    try {
      const response = await this.makeRequest(`/catalog/venues/${venueId}`);
      return response;
    } catch (error) {
      console.error('StubHubClient: Get venue failed', error);
      throw error;
    }
  }

  /**
   * Extract event data from StubHub URL
   * @param {string} url - StubHub event URL
   * @returns {Promise<Object>} Extracted event data
   */
  async extractFromUrl(url) {
    console.log('StubHubClient: Extracting from URL:', url);

    // Try to extract event ID from URL patterns
    let eventId = null;
    
    // Common StubHub URL patterns:
    // https://www.stubhub.com/event/12345/
    // https://stubhub.com/tickets/concert-name/12345/
    const urlPatterns = [
      /\/event\/(\d+)/,
      /\/(\d+)\/?$/,
      /\/tickets\/[^\/]+\/(\d+)/
    ];

    for (const pattern of urlPatterns) {
      const match = url.match(pattern);
      if (match) {
        eventId = match[1];
        break;
      }
    }

    if (!eventId) {
      throw new Error('Could not extract event ID from StubHub URL');
    }

    try {
      const event = await this.getEvent(eventId);
      return this.formatEventForExtraction(event, url);
    } catch (error) {
      console.error('StubHubClient: URL extraction failed', error);
      throw error;
    }
  }

  /**
   * Format StubHub event data for our extraction model
   * @param {Object} event - StubHub event object
   * @param {string} originalUrl - Original URL for reference
   * @returns {Object} Formatted event data
   */
  formatEventForExtraction(event, originalUrl = null) {
    const venue = event._embedded?.venue || {};
    const categories = event._embedded?.categories || [];
    
    return {
      platform: 'stubhub',
      eventId: event.id?.toString(),
      title: event.name || 'Unknown Event',
      venue: {
        name: venue.name || 'Unknown Venue',
        city: venue.city || '',
        state: venue.state_province || '',
        country: venue._embedded?.country?.name || '',
        address: `${venue.city || ''}, ${venue.state_province || ''}`
      },
      dateTime: {
        start: event.start_date ? new Date(event.start_date).toISOString() : null,
        end: event.end_date ? new Date(event.end_date).toISOString() : null,
        timezone: null, // StubHub doesn't provide timezone info
        formatted: event.start_date ? new Date(event.start_date).toLocaleDateString() : null
      },
      pricing: {
        currency: event.min_ticket_price?.currency_code || 'USD',
        minPrice: event.min_ticket_price?.amount || null,
        maxPrice: null, // StubHub only provides min price in catalog
        fees: null
      },
      categories: categories.map(cat => cat.name).filter(Boolean),
      description: null,
      images: [],
      urls: {
        event: originalUrl,
        tickets: originalUrl,
        api: `${this.apiUrl}/catalog/events/${event.id}`
      },
      metadata: {
        extractedAt: new Date().toISOString(),
        platform: 'stubhub',
        eventId: event.id?.toString(),
        status: event.status || 'unknown',
        type: event.type || 'Main',
        dateConfirmed: event.date_confirmed || false,
        timeConfirmed: event.time_confirmed || false
      },
      rawData: event
    };
  }

  /**
   * Find similar events based on extracted data
   * @param {Object} extractedData - Extracted event data
   * @param {number} limit - Number of similar events to return
   * @returns {Promise<Array>} Array of similar events
   */
  async findSimilarEvents(extractedData, limit = 5) {
    if (!extractedData.title) {
      console.warn('StubHubClient: No title provided for similarity search');
      return [];
    }

    try {
      // Search by event title
      const similarEvents = await this.searchEvents(extractedData.title, { 
        limit: limit * 2, // Get more to filter
        countryCode: 'US' // Default to US
      });

      // Calculate similarity scores and filter
      const scoredEvents = similarEvents.map(event => {
        const similarity = this.calculateEventSimilarity(extractedData, event);
        return {
          ...this.formatEventForExtraction(event),
          similarityScore: similarity
        };
      });

      // Sort by similarity and return top results
      return scoredEvents
        .filter(event => event.similarityScore > 0.3) // Minimum similarity threshold
        .sort((a, b) => b.similarityScore - a.similarityScore)
        .slice(0, limit);

    } catch (error) {
      console.error('StubHubClient: Similar events search failed', error);
      return [];
    }
  }

  /**
   * Calculate similarity between two events
   * @param {Object} event1 - First event
   * @param {Object} event2 - Second event
   * @returns {number} Similarity score (0-1)
   */
  calculateEventSimilarity(event1, event2) {
    let score = 0;
    let factors = 0;

    // Title similarity (most important)
    if (event1.title && event2.name) {
      const titleSimilarity = this.calculateStringSimilarity(
        event1.title.toLowerCase(),
        event2.name.toLowerCase()
      );
      score += titleSimilarity * 0.5;
      factors += 0.5;
    }

    // Venue similarity
    if (event1.venue?.name && event2._embedded?.venue?.name) {
      const venueSimilarity = this.calculateStringSimilarity(
        event1.venue.name.toLowerCase(),
        event2._embedded.venue.name.toLowerCase()
      );
      score += venueSimilarity * 0.3;
      factors += 0.3;
    }

    // Date similarity (if dates are close)
    if (event1.dateTime?.start && event2.start_date) {
      const date1 = new Date(event1.dateTime.start).getTime();
      const date2 = new Date(event2.start_date).getTime();
      const daysDiff = Math.abs(date1 - date2) / (1000 * 60 * 60 * 24);
      
      const dateSimilarity = daysDiff <= 1 ? 1 : (daysDiff <= 7 ? 0.5 : 0);
      score += dateSimilarity * 0.2;
      factors += 0.2;
    }

    return factors > 0 ? score / factors : 0;
  }

  /**
   * Calculate string similarity using Levenshtein distance
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Similarity score (0-1)
   */
  calculateStringSimilarity(str1, str2) {
    const distance = this.levenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);
    return maxLength === 0 ? 1 : (maxLength - distance) / maxLength;
  }

  /**
   * Calculate Levenshtein distance between two strings
   * @param {string} str1 - First string
   * @param {string} str2 - Second string
   * @returns {number} Edit distance
   */
  levenshteinDistance(str1, str2) {
    const matrix = Array(str2.length + 1).fill().map(() => Array(str1.length + 1).fill(0));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // deletion
          matrix[j - 1][i] + 1,     // insertion
          matrix[j - 1][i - 1] + cost // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Get client status and configuration
   * @returns {Object} Status information
   */
  getStatus() {
    return {
      name: 'StubHub API Client',
      configured: !!(this.consumerKey && this.consumerSecret),
      authenticated: !!(this.accessToken && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt),
      baseUrl: this.apiUrl,
      rateLimit: {
        requestsPerHour: this.rateLimit.requestsPerHour,
        remainingRequests: this.rateLimit.requestsPerHour - this.rateLimit.requestCount,
        resetTime: new Date(this.rateLimit.resetTime).toISOString()
      },
      lastError: null
    };
  }
}

module.exports = StubHubClient; 