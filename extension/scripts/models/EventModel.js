/**
 * EventModel.js - Core data model for ticket events
 * 
 * This class represents a standardized ticket event with pricing information
 * extracted from various ticketing platforms. It provides methods for fee
 * calculation and data validation.
 */

export class EventModel {
  constructor(data = {}) {
    // Core event information
    this.eventTitle = data.eventTitle || '';
    this.venue = data.venue || '';
    this.eventDate = data.eventDate || null;
    this.eventUrl = data.eventUrl || '';
    
    // Platform information
    this.sourcePlatform = data.sourcePlatform || '';
    this.extractedAt = data.extractedAt || new Date().toISOString();
    
    // Pricing information (stored in cents to avoid floating point issues)
    this.basePrice = this.validatePrice(data.basePrice);
    this.totalPrice = this.validatePrice(data.totalPrice);
    this.taxAmount = this.validatePrice(data.taxAmount || 0); // New: tax amount in cents
    
    // Additional fees breakdown (optional)
    this.fees = data.fees || [];
    this.taxes = data.taxes || 0;
    
    // Metadata
    this.sectionName = data.sectionName || '';
    this.rowNumber = data.rowNumber || '';
    this.seatNumbers = data.seatNumbers || '';
    this.ticketQuantity = data.ticketQuantity || 1;
    
    console.log('[EventModel] Created new event:', {
      platform: this.sourcePlatform,
      title: this.eventTitle,
      basePrice: this.basePrice,
      totalPrice: this.totalPrice
    });
  }

  /**
   * Validates and converts price to cents (integer)
   * @param {number|string} price - Price in dollars or cents
   * @returns {number} Price in cents
   */
  validatePrice(price) {
    if (price === null || price === undefined) return 0;
    
    let numericPrice = parseFloat(price);
    if (isNaN(numericPrice)) return 0;
    
    // Debug logging to help identify price conversion issues
    console.log('[EventModel] Price validation:', { 
      originalPrice: price, 
      numericPrice: numericPrice,
      isLikelyAlreadyCents: numericPrice > 500 && numericPrice % 1 === 0,
      willConvertToCents: numericPrice < 500
    });
    
    // IMPROVED LOGIC: Better detection of dollars vs cents
    // If it's a whole number > 500, it's likely already in cents (e.g., 6900, 8428)
    // If it's < 500 or has decimals, it's likely dollars (e.g., 69, 84.28)
    if (numericPrice < 500 || numericPrice % 1 !== 0) {
      // Likely dollars - convert to cents
      numericPrice = Math.round(numericPrice * 100);
      console.log('[EventModel] Converted dollars to cents:', numericPrice);
    } else {
      // Likely already cents - keep as is
      console.log('[EventModel] Price appears to already be in cents:', numericPrice);
    }
    
    console.log('[EventModel] Final price in cents:', numericPrice);
    return Math.max(0, Math.round(numericPrice));
  }

  /**
   * Calculate the fee percentage between base price and total price
   * @returns {number} Fee percentage (0-100)
   */
  calculateFeePercentage() {
    if (this.basePrice === 0) return 0;
    
    const feeAmount = this.totalPrice - this.basePrice;
    const feePercentage = (feeAmount / this.basePrice) * 100;
    
    return Math.max(0, Math.round(feePercentage * 100) / 100); // Round to 2 decimal places
  }

  /**
   * Categorize the fee level based on percentage
   * @returns {string} Fee category: 'Low', 'Medium', 'High'
   */
  getFeeCategory() {
    const feePercentage = this.calculateFeePercentage();
    
    if (feePercentage < 15) return 'Low';
    if (feePercentage <= 25) return 'Medium';
    return 'High';
  }

  /**
   * Get fee amount in dollars
   * @returns {number} Fee amount in dollars
   */
  getFeeAmount() {
    return (this.totalPrice - this.basePrice) / 100;
  }

  /**
   * Get base price in dollars
   * @returns {number} Base price in dollars
   */
  getBasePriceInDollars() {
    return this.basePrice / 100;
  }

  /**
   * Get total price in dollars
   * @returns {number} Total price in dollars
   */
  getTotalPriceInDollars() {
    return this.totalPrice / 100;
  }

  /**
   * Validate that the event has minimum required data
   * @returns {boolean} True if event is valid
   */
  isValid() {
    return (
      this.sourcePlatform.length > 0 &&
      this.basePrice >= 0 && // Allow 0 for checkout-only scenarios
      this.totalPrice > 0 &&
      this.totalPrice >= this.basePrice
    );
  }

  /**
   * Convert to backend API format
   * @returns {Object} Data formatted for backend API
   */
  toBackendFormat() {
    return {
      event_title: this.eventTitle,
      venue: this.venue,
      event_date: this.eventDate,
      event_url: this.eventUrl,
      source_platform: this.sourcePlatform,
      original_price: this.basePrice, // Backend expects original_price in cents
      total_price: this.totalPrice,   // Backend expects total_price in cents
      tax_amount: this.taxAmount,     // New: tax amount in cents
      fee_amount: this.totalPrice - this.basePrice,
      fee_percentage: this.calculateFeePercentage(),
      fee_category: this.getFeeCategory(),
      section_name: this.sectionName,
      row_number: this.rowNumber,
      seat_numbers: this.seatNumbers,
      ticket_quantity: this.ticketQuantity,
      extracted_at: this.extractedAt
    };
  }

  /**
   * Convert to JSON format for serialization and storage
   * @returns {Object} Serializable object representation
   */
  toJSON() {
    return {
      eventTitle: this.eventTitle,
      venue: this.venue,
      eventDate: this.eventDate,
      eventUrl: this.eventUrl,
      sourcePlatform: this.sourcePlatform,
      basePrice: this.basePrice,
      totalPrice: this.totalPrice,
      fees: this.fees,
      taxes: this.taxes,
      sectionName: this.sectionName,
      rowNumber: this.rowNumber,
      seatNumbers: this.seatNumbers,
      ticketQuantity: this.ticketQuantity,
      extractedAt: this.extractedAt,
      // Computed properties
      feeAmount: this.getFeeAmount(),
      feePercentage: this.calculateFeePercentage(),
      feeCategory: this.getFeeCategory(),
      basePriceInDollars: this.getBasePriceInDollars(),
      totalPriceInDollars: this.getTotalPriceInDollars(),
      isValid: this.isValid()
    };
  }

  /**
   * Create EventModel from extracted DOM data
   * @param {Object} extractedData - Raw data from extraction strategies
   * @returns {EventModel} New EventModel instance
   */
  static fromExtractedData(extractedData) {
    // Safely get current URL - handle both content script and background script contexts
    let currentUrl = '';
    try {
      if (typeof window !== 'undefined' && window.location) {
        currentUrl = window.location.href;
      }
    } catch (e) {
      // Background script context - URL should be provided in extractedData
      currentUrl = '';
    }
    
    return new EventModel({
      eventTitle: extractedData.title || extractedData.eventTitle,
      venue: extractedData.venue,
      eventDate: extractedData.date || extractedData.eventDate,
      eventUrl: extractedData.url || currentUrl,
      sourcePlatform: extractedData.platform || extractedData.sourcePlatform,
      basePrice: extractedData.basePrice || extractedData.originalPrice,
      totalPrice: extractedData.totalPrice || extractedData.finalPrice,
      taxAmount: extractedData.taxAmount || 0, // New: tax amount support
      sectionName: extractedData.section,
      rowNumber: extractedData.row,
      seatNumbers: extractedData.seats,
      ticketQuantity: extractedData.quantity || 1
    });
  }

  /**
   * Generate a summary string for logging/debugging
   * @returns {string} Human-readable summary
   */
  toString() {
    return `EventModel[${this.sourcePlatform}]: ${this.eventTitle} - $${this.getBasePriceInDollars()} → $${this.getTotalPriceInDollars()} (${this.getFeeCategory()} fees: ${this.calculateFeePercentage()}%)`;
  }
} 