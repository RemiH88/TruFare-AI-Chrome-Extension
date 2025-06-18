/**
 * ExtractionEngine.js - Advanced Ticket Extraction Engine
 * 
 * Coordinates multiple extraction strategies to provide the most accurate
 * and reliable ticket pricing information. Uses a priority-based system
 * to try strategies in order of reliability and accuracy.
 * 
 * Features:
 * - Strategy pattern for pluggable extraction methods
 * - Fallback system for maximum reliability
 * - Data validation and enhancement
 * - Performance monitoring and logging
 * - EventModel integration for consistent data format
 */

import { BasicTicketStrategy } from './strategies/BasicTicketStrategy.js';
import { PatternTicketStrategy } from './strategies/PatternTicketStrategy.js';
import { SeatGeekApiStrategy } from './strategies/SeatGeekApiStrategy.js';
import { TicketmasterApiStrategy } from './strategies/TicketmasterApiStrategy.js';
import { TicketmasterCheckoutStrategy } from './strategies/TicketmasterCheckoutStrategy.js';
import { StubHubApiStrategy } from './strategies/StubHubApiStrategy.js';
import { SimpleDOMStrategy } from './strategies/SimpleDOMStrategy.js';
import VividSeatsStrategy from './strategies/VividSeatsStrategy.js';
import { EventModel } from './models/EventModel.js';

export class ExtractionEngine {
  constructor() {
    this.strategies = [];
    this.currentContext = null;
    this.extractionHistory = [];
    this.performanceMetrics = {
      totalExtractions: 0,
      successfulExtractions: 0,
      averageTime: 0,
      strategyStats: {}
    };

    this.initializeStrategies();
    console.log('ExtractionEngine: Initialized with', this.strategies.length, 'strategies');
  }

  /**
   * Initialize and register all extraction strategies
   */
  initializeStrategies() {
    // Register strategies in priority order (highest priority first)
    this.registerStrategy(new VividSeatsStrategy()); // Priority: 85 - NEW: Revolutionary toggle extraction
    this.registerStrategy(new TicketmasterCheckoutStrategy()); // Priority: 85 - NEW: Checkout-focused Ticketmaster extraction
    this.registerStrategy(new SeatGeekApiStrategy()); // Priority: 80
    this.registerStrategy(new TicketmasterApiStrategy()); // Priority: 80
    this.registerStrategy(new StubHubApiStrategy()); // Priority: 80
    this.registerStrategy(new PatternTicketStrategy()); // Priority: 70
    this.registerStrategy(new BasicTicketStrategy()); // Priority: 60 
    this.registerStrategy(new SimpleDOMStrategy()); // Priority: 50 - Fallback

    console.log('ExtractionEngine: Registered strategies:', 
      this.strategies.map(s => `${s.name} (priority: ${s.priority})`));
  }

  /**
   * Register a new extraction strategy
   * @param {ExtractionStrategy} strategy - Strategy to register
   */
  registerStrategy(strategy) {
    if (!strategy || typeof strategy.canHandle !== 'function') {
      throw new Error('Invalid strategy: must implement canHandle method');
    }

    this.strategies.push(strategy);
    
    // Sort strategies by priority (highest first)
    this.strategies.sort((a, b) => b.priority - a.priority);

    // Initialize performance tracking for this strategy
    this.performanceMetrics.strategyStats[strategy.name] = {
      attempts: 0,
      successes: 0,
      failures: 0,
      averageTime: 0
    };

    console.log('ExtractionEngine: Registered strategy', strategy.name, 'with priority', strategy.priority);
  }

  /**
   * Extract ticket data from current page using best available strategy
   * @returns {Promise<Object|null>} Extracted data or null if extraction failed
   */
  async extract() {
    const startTime = Date.now();
    this.performanceMetrics.totalExtractions++;

    try {
      // Build current context
      this.currentContext = this.buildContext();
      
      console.log('ExtractionEngine: Starting extraction', {
        url: this.currentContext.url,
        platform: this.currentContext.platform,
        strategiesAvailable: this.strategies.length
      });

      // Try strategies in priority order
      for (const strategy of this.strategies) {
        if (await this.tryStrategy(strategy)) {
          const extractionTime = Date.now() - startTime;
          this.updatePerformanceMetrics(strategy.name, extractionTime, true);
          return this.lastExtractionResult;
        }
      }

      // No strategy succeeded
      console.warn('ExtractionEngine: All strategies failed');
      this.updatePerformanceMetrics('none', Date.now() - startTime, false);
      return null;

    } catch (error) {
      console.error('ExtractionEngine: Extraction error:', error);
      this.updatePerformanceMetrics('error', Date.now() - startTime, false);
      return null;
    }
  }

  /**
   * Try a specific extraction strategy
   * @param {ExtractionStrategy} strategy - Strategy to try
   * @returns {Promise<boolean>} True if strategy succeeded
   */
  async tryStrategy(strategy) {
    const strategyStartTime = Date.now();
    
    try {
      console.log('ExtractionEngine: Trying strategy', strategy.name);
      
      // Check if strategy can handle current context
      if (!strategy.canHandle(this.currentContext)) {
        console.log('ExtractionEngine: Strategy', strategy.name, 'cannot handle current context');
        return false;
      }

      // Update strategy stats
      this.performanceMetrics.strategyStats[strategy.name].attempts++;

      // Attempt extraction
      const extractedData = await strategy.extract(this.currentContext);
      
      if (!extractedData) {
        console.log('ExtractionEngine: Strategy', strategy.name, 'returned no data');
        this.performanceMetrics.strategyStats[strategy.name].failures++;
        return false;
      }

      // Validate extracted data
      if (!this.validateExtractedData(extractedData)) {
        console.warn('ExtractionEngine: Strategy', strategy.name, 'returned invalid data');
        this.performanceMetrics.strategyStats[strategy.name].failures++;
        return false;
      }

      // Enhance data with additional processing
      const enhancedData = await this.enhanceExtractedData(extractedData, strategy);

      // Create EventModel instance
      const eventModel = new EventModel(enhancedData);
      
      // Store successful result
      this.lastExtractionResult = eventModel.toJSON();
      this.addToHistory(this.lastExtractionResult, strategy.name);

      // Update success metrics
      const strategyTime = Date.now() - strategyStartTime;
      this.performanceMetrics.strategyStats[strategy.name].successes++;
      this.updateStrategyAverageTime(strategy.name, strategyTime);
      this.performanceMetrics.successfulExtractions++;

      console.log('ExtractionEngine: Strategy', strategy.name, 'succeeded in', strategyTime + 'ms');
      return true;

    } catch (error) {
      console.error('ExtractionEngine: Strategy', strategy.name, 'error:', error);
      this.performanceMetrics.strategyStats[strategy.name].failures++;
      return false;
    }
  }

  /**
   * Build context object for current page
   * @returns {Object} Context object
   */
  buildContext() {
    const context = {
      url: window.location.href,
      hostname: window.location.hostname,
      pathname: window.location.pathname,
      platform: this.detectPlatform(),
      pageTitle: document.title,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      dom: {
        hasEventTitle: !!document.querySelector('[data-testid="event-title"]'),
        hasPriceElements: !!document.querySelector('[class*="price"], [class*="cost"], [class*="fee"]'),
        hasVenueInfo: !!document.querySelector('[class*="venue"], [class*="location"]')
      }
    };

    return context;
  }

  /**
   * Detect current platform
   * @returns {string|null} Platform name or null
   */
  detectPlatform() {
    const hostname = window.location.hostname;
    const pageTitle = document.title;
    const href = window.location.href;
    
    // Check for test page first
    if (pageTitle.includes('SeatGeek') || 
        document.querySelector('[data-testid="event-title"]') ||
        href.includes('test-seatgeek-page.html') ||
        href.startsWith('file://') && pageTitle.includes('SeatGeek')) {
      return 'SeatGeek';
    }

    if (hostname.includes('seatgeek.com')) return 'SeatGeek';
    if (hostname.includes('ticketmaster.com')) return 'Ticketmaster';
    if (hostname.includes('stubhub.com')) return 'StubHub';
    if (hostname.includes('livenation.com')) return 'LiveNation';
    if (hostname.includes('vividseats.com')) return 'Vivid Seats';
    
    return null;
  }

  /**
   * Validate extracted data meets minimum requirements
   * @param {Object} data - Extracted data to validate
   * @returns {boolean} True if data is valid
   */
  validateExtractedData(data) {
    if (!data || typeof data !== 'object') {
      return false;
    }

    // Must have at least event title
    if (!data.eventTitle || typeof data.eventTitle !== 'string') {
      return false;
    }

    // Must have some pricing information
    if (!data.basePrice && !data.totalPrice) {
      return false;
    }

    // Pricing must be valid numbers if present
    if (data.basePrice && (typeof data.basePrice !== 'number' || data.basePrice <= 0)) {
      return false;
    }

    if (data.totalPrice && (typeof data.totalPrice !== 'number' || data.totalPrice <= 0)) {
      return false;
    }

    return true;
  }

  /**
   * Enhance extracted data with additional processing
   * @param {Object} data - Base extracted data
   * @param {ExtractionStrategy} strategy - Strategy that extracted the data
   * @returns {Promise<Object>} Enhanced data
   */
  async enhanceExtractedData(data, strategy) {
    try {
      const enhanced = { ...data };

      // Add extraction metadata
      enhanced.extraction = {
        strategy: strategy.name,
        timestamp: new Date().toISOString(),
        url: this.currentContext.url,
        platform: this.currentContext.platform,
        confidence: this.calculateConfidence(data, strategy)
      };

      // Calculate fees if we have both base and total price
      if (enhanced.basePrice && enhanced.totalPrice) {
        const feeAmount = enhanced.totalPrice - enhanced.basePrice;
        const feePercentage = (feeAmount / enhanced.basePrice) * 100;
        
        enhanced.fees = {
          amount: feeAmount,
          percentage: Math.round(feePercentage * 100) / 100,
          category: this.categorizeFees(feePercentage)
        };
      }

      // Add platform-specific enhancements
      if (strategy.enhanceData && typeof strategy.enhanceData === 'function') {
        const strategyEnhanced = await strategy.enhanceData(enhanced);
        Object.assign(enhanced, strategyEnhanced);
      }

      return enhanced;

    } catch (error) {
      console.error('ExtractionEngine: Data enhancement error:', error);
      return data; // Return original data if enhancement fails
    }
  }

  /**
   * Calculate confidence score for extracted data
   * @param {Object} data - Extracted data
   * @param {ExtractionStrategy} strategy - Strategy used
   * @returns {number} Confidence score (0-1)
   */
  calculateConfidence(data, strategy) {
    let confidence = 0.5; // Base confidence

    // Strategy-based confidence
    if (strategy.name.includes('Api')) {
      confidence += 0.3; // API strategies are more reliable
    } else if (strategy.name.includes('Pattern')) {
      confidence += 0.2; // Pattern strategies are moderately reliable
    } else {
      confidence += 0.1; // DOM strategies are less reliable
    }

    // Data completeness bonus
    if (data.eventTitle && data.venue && data.eventDate) {
      confidence += 0.1;
    }

    // Pricing completeness bonus
    if (data.basePrice && data.totalPrice) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Categorize fee percentage
   * @param {number} percentage - Fee percentage
   * @returns {string} Fee category
   */
  categorizeFees(percentage) {
    if (percentage < 15) return 'Low';
    if (percentage <= 25) return 'Medium';
    return 'High';
  }

  /**
   * Add extraction to history
   * @param {Object} data - Extracted data
   * @param {string} strategyName - Strategy that extracted the data
   */
  addToHistory(data, strategyName) {
    this.extractionHistory.push({
      timestamp: new Date().toISOString(),
      url: this.currentContext.url,
      strategy: strategyName,
      eventTitle: data.eventTitle,
      basePrice: data.basePrice,
      totalPrice: data.totalPrice,
      confidence: data.extraction?.confidence
    });

    // Keep only last 50 extractions
    if (this.extractionHistory.length > 50) {
      this.extractionHistory = this.extractionHistory.slice(-50);
    }
  }

  /**
   * Update performance metrics
   * @param {string} strategyName - Strategy name
   * @param {number} time - Extraction time in ms
   * @param {boolean} success - Whether extraction succeeded
   */
  updatePerformanceMetrics(strategyName, time, success) {
    // Update overall average time
    const totalTime = this.performanceMetrics.averageTime * (this.performanceMetrics.totalExtractions - 1) + time;
    this.performanceMetrics.averageTime = totalTime / this.performanceMetrics.totalExtractions;
  }

  /**
   * Update strategy-specific average time
   * @param {string} strategyName - Strategy name
   * @param {number} time - Time in ms
   */
  updateStrategyAverageTime(strategyName, time) {
    const stats = this.performanceMetrics.strategyStats[strategyName];
    if (stats) {
      const totalTime = stats.averageTime * (stats.attempts - 1) + time;
      stats.averageTime = totalTime / stats.attempts;
    }
  }

  /**
   * Get extraction engine status and statistics
   * @returns {Object} Status object
   */
  getStatus() {
    return {
      strategies: this.strategies.map(s => ({
        name: s.name,
        priority: s.priority,
        supportedPlatforms: s.supportedPlatforms
      })),
      performance: this.performanceMetrics,
      history: this.extractionHistory.slice(-10), // Last 10 extractions
      currentContext: this.currentContext
    };
  }

  /**
   * Test all strategies for current page
   * @returns {Promise<Object>} Test results
   */
  async testStrategies() {
    const context = this.buildContext();
    const results = {};

    for (const strategy of this.strategies) {
      try {
        const canHandle = strategy.canHandle(context);
        const status = strategy.getStatus ? await strategy.getStatus() : { available: true };
        
        results[strategy.name] = {
          canHandle,
          priority: strategy.priority,
          status,
          supportedPlatforms: strategy.supportedPlatforms
        };
      } catch (error) {
        results[strategy.name] = {
          canHandle: false,
          error: error.message
        };
      }
    }

    return results;
  }
} 