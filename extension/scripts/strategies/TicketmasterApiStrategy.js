/**
 * TicketmasterApiStrategy.js - Ticketmaster Official API Extraction Strategy
 * 
 * This strategy uses the official Ticketmaster Discovery API via backend to extract
 * accurate event and pricing information. It provides reliable data but requires
 * API calls and rate limiting considerations.
 * 
 * Extends ExtractionStrategy to provide consistent plugin interface.
 */

import { ExtractionStrategy } from './ExtractionStrategy.js';

export class TicketmasterApiStrategy extends ExtractionStrategy {
  constructor() {
    super('TicketmasterApiStrategy', 80); // Highest priority for official API data
    this.supportedPlatforms = ['Ticketmaster'];
    this.backendUrl = 'https://trufare-ai-chrome-extension-production.up.railway.app'; // Backend API URL
    this.log('Initialized for Ticketmaster API extraction');
  }

  /**
   * Check if this strategy can handle the current page/context
   * @param {Object} context - Current page context (URL, DOM, etc.)
   * @returns {boolean} True if strategy can handle this context
   */
  canHandle(context) {
    const hostname = window.location.hostname;
    const url = window.location.href;
    
    // Only handle Ticketmaster URLs with event IDs
    const isTicketmaster = hostname.includes('ticketmaster.com');
    const hasEventId = url.match(/\/event\/([A-Z0-9]+)/);
    
    const canHandle = isTicketmaster && hasEventId;
    
    this.log('Can handle check', { 
      hostname, 
      url, 
      isTicketmaster, 
      hasEventId: !!hasEventId,
      canHandle 
    });
    
    return canHandle;
  }

  /**
   * Extract ticket data using Ticketmaster API
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    this.log('Starting API extraction', window.location.href);

    try {
      const url = window.location.href;
      
      // Extract event ID from URL
      const eventIdMatch = url.match(/\/event\/([A-Z0-9]+)/);
      if (!eventIdMatch) {
        this.log('No event ID found in URL');
        return null;
      }

      const eventId = eventIdMatch[1];
      this.log('Extracting event via API', { eventId });

      // Get user authentication token for backend API calls
      const authToken = await this.getAuthToken();
      if (!authToken) {
        this.logError('No authentication token available');
        return null;
      }

      // Call backend API to extract event data
      const extractedData = await this.callBackendExtraction(url, authToken);
      
      if (!extractedData) {
        this.log('Backend API extraction returned no data');
        return null;
      }

      this.log('API extraction successful', {
        eventTitle: extractedData.eventTitle,
        basePrice: extractedData.basePrice,
        totalPrice: extractedData.totalPrice
      });

      return extractedData;

    } catch (error) {
      this.logError('API extraction error', { error: error.message, stack: error.stack });
      return null;
    }
  }

  /**
   * Get authentication token from chrome storage
   * @returns {Promise<string|null>} Auth token or null
   */
  async getAuthToken() {
    try {
      return new Promise((resolve) => {
        chrome.storage.local.get(['trufareAuthStatus'], (result) => {
          if (chrome.runtime.lastError) {
            console.error('TicketmasterApiStrategy: Error getting auth token:', chrome.runtime.lastError);
            resolve(null);
            return;
          }

          const authStatus = result.trufareAuthStatus;
          if (authStatus && authStatus.isAuthenticated && authStatus.supabaseJWT) {
            resolve(authStatus.supabaseJWT);
          } else {
            resolve(null);
          }
        });
      });
    } catch (error) {
      this.logError('Failed to get auth token', error);
      return null;
    }
  }

  /**
   * Call backend API to extract event data
   * @param {string} url - Ticketmaster URL to extract from
   * @param {string} authToken - Authentication token
   * @returns {Promise<Object|null>} Extracted data or null
   */
  async callBackendExtraction(url, authToken) {
    try {
      const response = await fetch(`${this.backendUrl}/api/extraction/ticketmaster`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        throw new Error(`Backend API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      if (data.success && data.data) {
        return data.data;
      } else {
        this.logError('Backend extraction failed', data.error || 'Unknown error');
        return null;
      }

    } catch (error) {
      this.logError('Backend API call failed', { error: error.message });
      return null;
    }
  }

  /**
   * Enhance extracted data with additional API calls if needed
   * @param {Object} data - Base extracted data
   * @returns {Promise<Object>} Enhanced data
   */
  async enhanceData(data) {
    try {
      // Could add additional API calls here for:
      // - Similar events
      // - Venue details
      // - Attraction information
      // - Price ranges and availability
      
      this.log('Data enhancement complete');
      return data;

    } catch (error) {
      this.logError('Data enhancement failed', error);
      return data; // Return original data if enhancement fails
    }
  }

  /**
   * Get strategy status and API availability
   * @returns {Promise<Object>} Strategy status
   */
  async getStatus() {
    try {
      const response = await fetch(`${this.backendUrl}/api/extraction/status`);
      
      if (response.ok) {
        const status = await response.json();
        return {
          available: true,
          apiStatus: status.ticketmaster || { configured: false },
          ...this.getMetadata()
        };
      } else {
        return {
          available: false,
          error: 'Backend not available',
          ...this.getMetadata()
        };
      }
    } catch (error) {
      return {
        available: false,
        error: error.message,
        ...this.getMetadata()
      };
    }
  }

  /**
   * Test API connectivity and authentication
   * @returns {Promise<boolean>} True if API is working
   */
  async testConnection() {
    try {
      const authToken = await this.getAuthToken();
      if (!authToken) {
        this.log('Test connection failed: No auth token');
        return false;
      }

      const response = await fetch(`${this.backendUrl}/api/extraction/test`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });

      const isWorking = response.ok;
      this.log('Connection test result', { isWorking, status: response.status });
      
      return isWorking;

    } catch (error) {
      this.logError('Connection test failed', error);
      return false;
    }
  }
} 