/**
 * SimpleDOMStrategy.js - Fallback DOM Text Extraction Strategy
 * 
 * This strategy provides a fallback method for extracting ticket information
 * using simple DOM text reading. Designed to work on platforms with strict
 * CSP policies (like Ticketmaster) where complex API strategies fail.
 * 
 * Extends ExtractionStrategy to provide consistent plugin interface.
 */

import { ExtractionStrategy } from './ExtractionStrategy.js';

export class SimpleDOMStrategy extends ExtractionStrategy {
  constructor() {
    // Higher priority for checkout pages where pattern extraction fails
    const priority = window.location.hostname.includes('checkout.ticketmaster.com') ? 75 : 50;
    super('SimpleDOMStrategy', priority);
    this.supportedPlatforms = ['Ticketmaster', 'StubHub', 'Generic'];
    this.log('Initialized as fallback DOM text extraction strategy with priority:', priority);
  }

  /**
   * Check if this strategy can handle the current page/context
   * This strategy can handle any page as a fallback
   * @param {Object} context - Current page context
   * @returns {boolean} True if strategy can handle this context
   */
  canHandle(context) {
    const hostname = window.location.hostname;
    
    // This strategy works for any ticket platform as a fallback
    const isTicketPlatform = hostname.includes('ticketmaster.com') ||
                            hostname.includes('stubhub.com') ||
                            hostname.includes('livenation.com') ||
                            hostname.includes('vividseats.com');
    
    this.log('Can handle check', { 
      hostname, 
      isTicketPlatform
    });
    
    return isTicketPlatform;
  }

  /**
   * Extract ticket data using simple DOM text reading
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
   */
  async extract(context) {
    this.log('SimpleDOMStrategy starting extraction');
    
    try {
      const data = {
        platform: this.detectPlatform(),
        url: context.url || window.location.href,
        title: '',
        venue: '',
        date: '',
        basePrice: null,
        totalPrice: null,
        serviceFee: null,
        tax: null
      };

      // Get page text for analysis
      const pageText = document.body.innerText;
      
      // 🚨 ENHANCED DEBUGGING for Beyoncé issue
      this.log('🎵 DEBUGGING EXTRACTION:');
      this.log('- URL:', data.url);
      this.log('- Platform:', data.platform);
      this.log('- Page text sample (first 500 chars):', pageText.substring(0, 500));
      
      // Extract all components
      this.extractEventTitle(data, pageText);
      this.extractVenue(data, pageText);
      this.extractDate(data, pageText);
      this.extractPricingFromText(data, pageText);

      // 🚨 CRITICAL: Prevent "Ticketmaster" from being saved as event title
      if (data.title && (data.title.toLowerCase() === 'ticketmaster' || 
                         data.title.toLowerCase().includes('checkout') ||
                         data.title.toLowerCase().includes('delivery') ||
                         data.title.toLowerCase().includes('parking'))) {
        this.log('⚠️ Detected generic title, attempting URL extraction fallback');
        
        // Try to extract from URL as fallback
        const url = window.location.href;
        const edpMatch = url.match(/edp=([^&]+)/);
        if (edpMatch) {
          try {
            const decodedEdp = decodeURIComponent(edpMatch[1]);
            const pathMatch = decodedEdp.match(/\/([^\/]+)-[a-z-]+-\d{2}-\d{2}-\d{4}/i);
            if (pathMatch) {
              let eventName = pathMatch[1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
              if (eventName.length > 3 && !eventName.match(/^(www|https?|tickets?)$/i)) {
                data.title = eventName;
                this.log('✅ Replaced generic title with URL extraction:', data.title);
              }
            }
          } catch (error) {
            this.log('URL fallback failed:', error.message);
          }
        }
        
        // If still generic, set to empty to trigger other strategies
        if (data.title && (data.title.toLowerCase() === 'ticketmaster' || 
                           data.title.toLowerCase().includes('checkout'))) {
          data.title = '';
          this.log('⚠️ Cleared generic title to allow other strategies');
        }
      }

      // 🚨 ENHANCED DEBUG: Log what we extracted
      this.log('🔍 RAW EXTRACTION RESULTS:');
      this.log('- Title:', data.title);
      this.log('- Venue:', data.venue);
      this.log('- Base Price:', data.basePrice);
      this.log('- Total Price:', data.totalPrice);
      this.log('- Service Fee:', data.serviceFee);
      this.log('- Tax:', data.tax);

      // Enhanced validation with fallback calculations
      if (!data.totalPrice && !data.basePrice) {
        this.log('❌ Failed to extract any pricing data');
        return null;
      }

      // If we have total and service fee but no base price, calculate it
      if (data.totalPrice && !data.basePrice && (data.serviceFee || data.tax)) {
        const totalFees = (data.serviceFee || 0) + (data.tax || 0);
        if (totalFees > 0 && totalFees < data.totalPrice) {
          data.basePrice = data.totalPrice - totalFees;
          data.feeAmount = totalFees;
          data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
          this.log('✅ Calculated base price from total and fees:', { basePrice: data.basePrice, totalFees });
        }
      }

      // If we still don't have both prices, try a more aggressive search
      if (!data.totalPrice || !data.basePrice) {
        this.log('⚠️ Attempting aggressive price extraction fallback');
        this.aggressivePriceExtraction(data, document.body.innerText);
      }

      // 🚨 ENHANCED DEBUG: Log results after fallback
      this.log('🔍 AFTER FALLBACK RESULTS:');
      this.log('- Base Price:', data.basePrice);
      this.log('- Total Price:', data.totalPrice);
      this.log('- Service Fee:', data.serviceFee);
      this.log('- Tax:', data.tax);
      this.log('- Ticket Quantity:', data.ticketQuantity);

      // Final validation - we need at least total price
      if (!data.totalPrice) {
        this.log('❌ Failed to extract total price - cannot proceed');
        return null;
      }

      // If we have total but no base, estimate base as 80% of total (20% fees)
      if (!data.basePrice && data.totalPrice) {
        data.basePrice = Math.round(data.totalPrice * 0.8 * 100) / 100; // Estimate 20% fees
        data.feeAmount = data.totalPrice - data.basePrice;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        this.log('✅ Estimated base price (80% of total):', { basePrice: data.basePrice, estimated: true });
      }

      // 🚨 ENHANCED VALIDATION - Check for potential backend errors
      this.log('🔍 FINAL VALIDATION CHECK:');
      this.log('- Base Price > 0:', data.basePrice > 0);
      this.log('- Total Price > 0:', data.totalPrice > 0);
      this.log('- Total >= Base:', data.totalPrice >= data.basePrice);
      this.log('- Base Price type:', typeof data.basePrice);
      this.log('- Total Price type:', typeof data.totalPrice);
      
      // NEW: Additional validation to prevent backend errors
      const validationErrors = [];
      
      if (!data.basePrice || data.basePrice <= 0) {
        validationErrors.push('Base price must be positive');
      }
      
      if (!data.totalPrice || data.totalPrice <= 0) {
        validationErrors.push('Total price must be positive');
      }
      
      if (data.totalPrice < data.basePrice) {
        validationErrors.push(`Total price ($${data.totalPrice}) cannot be less than base price ($${data.basePrice})`);
      }
      
      if (typeof data.basePrice !== 'number' || typeof data.totalPrice !== 'number') {
        validationErrors.push('Prices must be numbers');
      }
      
      // Check for reasonable price ranges (tickets usually $5-$5000)
      if (data.basePrice < 5 || data.basePrice > 5000) {
        validationErrors.push(`Base price ($${data.basePrice}) seems unreasonable`);
      }
      
      if (data.totalPrice < 5 || data.totalPrice > 10000) {
        validationErrors.push(`Total price ($${data.totalPrice}) seems unreasonable`);
      }
      
      if (validationErrors.length > 0) {
        this.log('❌ VALIDATION ERRORS FOUND:');
        validationErrors.forEach(error => this.log('  - ' + error));
        this.log('❌ Rejecting extraction to prevent backend errors');
        return null;
      }
      
      // 🎯 SUCCESS - Log final clean data
      this.log('✅ VALIDATION PASSED - Final extracted data:');
      this.log('- Event Title:', data.title);
      this.log('- Venue:', data.venue);
      this.log('- Base Price:', `$${data.basePrice}`);
      this.log('- Total Price:', `$${data.totalPrice}`);
      this.log('- Fee Amount:', `$${data.totalPrice - data.basePrice}`);
      this.log('- Fee Percentage:', `${(((data.totalPrice - data.basePrice) / data.basePrice) * 100).toFixed(2)}%`);
      
      const isValid = data.basePrice > 0 && data.totalPrice > 0 && data.totalPrice >= data.basePrice;
      this.log('- Overall Valid:', isValid);
      
      if (!isValid) {
        this.log('❌ FINAL VALIDATION FAILED - returning null');
        return null;
      }

      // 🔧 Map data to ExtractionEngine expected format
      const detectedPlatform = this.detectPlatform();
      const mappedData = {
        eventTitle: data.title,  // ExtractionEngine expects 'eventTitle', not 'title'
        title: data.title,       // Keep both for compatibility  
        venue: data.venue,
        date: data.date,
        basePrice: data.basePrice,
        totalPrice: data.totalPrice,
        platform: detectedPlatform,
        sourcePlatform: detectedPlatform, // Backend expects 'sourcePlatform'
        section: data.section,
        row: data.row,
        seats: data.seats,
        quantity: data.quantity || data.ticketQuantity || 1,
        // Include all original data as well
        ...data
      };

      this.log('✅ Simple DOM extraction successful', mappedData);
      return mappedData;

    } catch (error) {
      this.logError('❌ Simple DOM extraction error', { error: error.message, stack: error.stack });
      return null;
    }
  }

  /**
   * Detect platform from hostname
   * @returns {string} Platform name
   */
  detectPlatform() {
    const hostname = window.location.hostname;
    
    if (hostname.includes('ticketmaster.com')) return 'Ticketmaster';
    if (hostname.includes('stubhub.com')) return 'StubHub';
    if (hostname.includes('livenation.com')) return 'LiveNation';
    
    return 'Unknown Platform';
  }

  /**
   * Extract pricing from page text using patterns
   * @param {Object} data - Data object to enhance
   * @param {string} pageText - Full page text
   */
  extractPricingFromText(data, pageText) {
    this.log('Extracting pricing from text');

    // 🔧 ENHANCED: StubHub pricing patterns for BOTH listing and checkout pages
    // StubHub shows prices like "$188 each total" (listing) or "2 × US$ 170" (checkout)
    if (window.location.hostname.includes('stubhub.com')) {
      this.log('🎯 Using StubHub-specific pricing extraction');
      
      // NEW: Handle checkout page format "Tickets2 × US$ 170" and "Fees2 × US$ 19"
      // Note: The text shows as "Tickets2" and "Fees2" (no space between word and number)
      const checkoutTicketMatch = pageText.match(/Tickets?\s*(\d+)\s*×\s*US\$?\s*(\d+(?:\.\d{2})?)/i);
      const checkoutFeesMatch = pageText.match(/Fees?\s*(\d+)\s*×\s*US\$?\s*(\d+(?:\.\d{2})?)/i);
      
      if (checkoutTicketMatch && checkoutFeesMatch) {
        const ticketQuantity = parseInt(checkoutTicketMatch[1]);
        const ticketPrice = parseFloat(checkoutTicketMatch[2]);
        const feeQuantity = parseInt(checkoutFeesMatch[1]);
        const feePrice = parseFloat(checkoutFeesMatch[2]);
        
        this.log('🎯 Found StubHub checkout format:', {
          ticketQuantity, ticketPrice, feeQuantity, feePrice
        });
        
        // Calculate totals
        data.basePrice = ticketPrice * ticketQuantity;
        data.serviceFee = feePrice * feeQuantity;
        data.totalPrice = data.basePrice + data.serviceFee;
        data.ticketQuantity = ticketQuantity;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        
        this.log('✅ StubHub checkout pricing extracted:', {
          basePrice: data.basePrice,
          serviceFee: data.serviceFee,
          totalPrice: data.totalPrice,
          feePercentage: data.feePercentage + '%'
        });
        
        return; // Early return for checkout format
      }
      
      // FALLBACK: Original listing page patterns
      const stubhubTotalPatterns = [
        /\$(\d+(?:\.\d{2})?)\s+each(?:\s+total)?/gi,
        /\$(\d+(?:\.\d{2})?)\s+incl\.\s+fees\s+each/gi,
        /\$(\d+(?:\.\d{2})?)\s+(?:total\s+)?each/gi
      ];
      
      let totalPricePerTicket = null;
      let ticketQuantity = 1;
      
      // Extract quantity
      const quantityMatch = pageText.match(/(?:Quantity\s+)?(\d+)\s+tickets?|(\d+)\s+tickets?\s+together/gi);
      if (quantityMatch) {
        const match = quantityMatch[0].match(/(\d+)/);
        if (match) {
          ticketQuantity = parseInt(match[1]);
          this.log('Found StubHub quantity:', ticketQuantity);
        }
      }
      
      // Extract URL quantity parameter
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.has('quantity')) {
        ticketQuantity = parseInt(urlParams.get('quantity')) || ticketQuantity;
        this.log('Found quantity from URL:', ticketQuantity);
      }
      
      // Extract total price per ticket
      for (const pattern of stubhubTotalPatterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(pageText);
        if (match) {
          totalPricePerTicket = parseFloat(match[1]);
          this.log('Found StubHub total price per ticket:', totalPricePerTicket);
          break;
        }
      }
      
      if (totalPricePerTicket && totalPricePerTicket > 0) {
        // Calculate totals
        data.totalPrice = totalPricePerTicket * ticketQuantity;
        data.ticketQuantity = ticketQuantity;
        
        // Estimate base price vs fees (StubHub fees typically 10-20%, use 15% average)
        const estimatedFeePercentage = 0.15;
        const estimatedBasePrice = totalPricePerTicket / (1 + estimatedFeePercentage);
        const estimatedFeePerTicket = totalPricePerTicket - estimatedBasePrice;
        
        data.basePrice = Math.round(estimatedBasePrice * ticketQuantity * 100) / 100;
        data.serviceFee = Math.round(estimatedFeePerTicket * ticketQuantity * 100) / 100;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        data.estimatedBreakdown = true;
        
        this.log('✅ StubHub pricing extracted:', {
          totalPricePerTicket: totalPricePerTicket,
          quantity: ticketQuantity,
          totalPrice: data.totalPrice,
          estimatedBasePrice: data.basePrice,
          estimatedFees: data.serviceFee,
          feePercentage: data.feePercentage + '%'
        });
        
                return; // Early return for StubHub
      }
    }

    // 🔧 ENHANCED TICKETMASTER PRICING (Apply StubHub solutions) - WITH QUANTITY DETECTION
    if (window.location.hostname.includes('ticketmaster.com')) {
      this.log('🎯 Using enhanced Ticketmaster pricing extraction with StubHub solutions');
      
      // CRITICAL FIX: Look for quantity information first
      let ticketQuantity = 1;
      
      // PRIORITY 1: Extract quantity from "x 1" patterns in pricing section
      const quantityPatterns = [
        /Standard\s+Admission:\s*\$[\d,]+\.?\d*\s*x\s*(\d+)/gi,
        /Limited\s+View\s+Seating:\s*\$[\d,]+\.?\d*\s*x\s*(\d+)/gi,
        /Standard\s+Ticket:\s*\$[\d,]+\.?\d*\s*x\s*(\d+)/gi,
        /\$[\d,]+\.?\d*\s*x\s*(\d+)/gi,
        /(\d+)\s*×\s*\$[\d,]+\.?\d*/gi,
        /(\d+)\s*tickets?/gi
      ];
      
      for (const pattern of quantityPatterns) {
        const matches = pageText.match(pattern);
        if (matches) {
          for (const match of matches) {
            const qtyMatch = match.match(/(\d+)/);
            if (qtyMatch) {
              const qty = parseInt(qtyMatch[1]);
              if (qty > 0 && qty <= 10) { // Reasonable quantity range
                ticketQuantity = qty;
                this.log('✅ Found Ticketmaster quantity:', ticketQuantity, 'from pattern:', pattern.source);
                break;
              }
            }
          }
          if (ticketQuantity >= 1) break;
        }
      }
      
      // PRIORITY 2: Extract TOTAL price from checkout summary (not individual prices)
      const totalPricePatterns = [
        // Look for "TOTAL $43.19" from right column (most reliable)
        /TOTAL\s*\(incl\.\s*[^)]+\)\s*\$?([\d,]+\.?\d*)/i,
        /TOTAL\s*\$?([\d,]+\.?\d*)/i,
        /Order\s+Total[^$]*\$?([\d,]+\.?\d*)/i,
        /Your\s+Total[^$]*\$?([\d,]+\.?\d*)/i,
        // Generic total pattern
        /Total[^$]*\$?([\d,]+\.?\d*)/i
      ];
      
      for (const pattern of totalPricePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          const totalPrice = parseFloat(match[1].replace(/,/g, ''));
          if (totalPrice > 5 && totalPrice < 10000) { // Reasonable total price range
            data.totalPrice = totalPrice;
            this.log('✅ Found Ticketmaster total price:', data.totalPrice, 'from pattern:', pattern.source);
            break;
          }
        }
      }
      
      // PRIORITY 3: Extract base ticket price (individual price, NOT total)
      const basePricePatterns = [
        // Look for "Standard Admission: $29.99 x 1" - extract the UNIT price ($29.99)
        /Standard\s+Admission:\s*\$?([\d,]+\.?\d*)\s*x\s*\d+/gi,
        // Look for "Limited View Seating: $38.50 x 1" - extract the UNIT price ($38.50)
        /Limited\s+View\s+Seating:\s*\$?([\d,]+\.?\d*)\s*x\s*\d+/gi,
        // Look for "Standard Ticket: $31.00 x 2" - extract the UNIT price ($31.00)
        /Standard\s+Ticket:\s*\$?([\d,]+\.?\d*)\s*x\s*\d+/gi,
        // Generic pattern for unit price with quantity
        /\$?([\d,]+\.?\d*)\s*x\s*\d+/gi,
        // Fallback: look for individual ticket price in tickets section
        /Tickets\s*\n?[^$]*\$?([\d,]+\.?\d*)/gi
      ];
      
      for (const pattern of basePricePatterns) {
        const matches = pageText.match(pattern);
        if (matches) {
          for (const match of matches) {
            const priceMatch = match.match(/\$?([\d,]+\.?\d*)/);
            if (priceMatch) {
              const unitPrice = parseFloat(priceMatch[1].replace(/,/g, ''));
              if (unitPrice > 5 && unitPrice < 500) { // Reasonable unit price range
                // Calculate total base price = unit price × quantity
                data.basePrice = unitPrice * ticketQuantity;
                data.ticketQuantity = ticketQuantity;
                this.log('✅ Found Ticketmaster unit price:', unitPrice, '× quantity:', ticketQuantity, '= base price:', data.basePrice);
                break;
              }
            }
          }
          if (data.basePrice) break;
        }
      }
      
      // PRIORITY 4: Extract service fees
      const serviceFeePatterns = [
        /Service\s+Fee\s*\$?([\d,]+\.?\d*)/i,
        /Fees\s*\n?[^$]*\$?([\d,]+\.?\d*)/i,
        /Processing\s+Fee[^$]*\$?([\d,]+\.?\d*)/i
      ];
      
      for (const pattern of serviceFeePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          data.serviceFee = parseFloat(match[1].replace(/,/g, ''));
          this.log('✅ Found Ticketmaster service fee:', data.serviceFee);
          break;
        }
      }
      
      // PRIORITY 5: Calculate missing values and validate
      if (data.totalPrice && data.basePrice && data.serviceFee) {
        // All values found - validate they add up correctly
        const calculatedTotal = data.basePrice + data.serviceFee;
        if (Math.abs(calculatedTotal - data.totalPrice) > 0.02) {
          this.log('⚠️ Price mismatch detected - using extraction as-is:', {
            basePrice: data.basePrice,
            serviceFee: data.serviceFee, 
            calculatedTotal: calculatedTotal,
            actualTotal: data.totalPrice
          });
        }
        
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        
        this.log('✅ Complete Ticketmaster pricing extracted:', {
          basePrice: data.basePrice,
          serviceFee: data.serviceFee,
          totalPrice: data.totalPrice,
          quantity: data.ticketQuantity,
          feePercentage: data.feePercentage + '%'
        });
        
        return; // Early return with complete data
      }
      
      // 🚨 CRITICAL VALIDATION: Prevent invalid pricing data
      if (data.totalPrice && data.basePrice) {
        // Validate that total >= base (basic sanity check)
        if (data.totalPrice < data.basePrice) {
          this.log('❌ VALIDATION ERROR: Total price cannot be less than base price', {
            totalPrice: data.totalPrice,
            basePrice: data.basePrice
          });
          // Reset invalid data
          data.totalPrice = null;
          data.basePrice = null;
          data.serviceFee = null;
        }
      }
      
      if (data.totalPrice && data.serviceFee && !data.basePrice) {
        // Calculate base price from total - service fee
        data.basePrice = data.totalPrice - data.serviceFee;
        // Validate calculated base price is positive
        if (data.basePrice > 0) {
          data.feeAmount = data.serviceFee;
          data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
          
          this.log('✅ Calculated Ticketmaster base price from total - fees:', {
            totalPrice: data.totalPrice,
            serviceFee: data.serviceFee,
            calculatedBasePrice: data.basePrice,
            feePercentage: data.feePercentage + '%'
          });
          
          return; // Early return
        } else {
          this.log('❌ VALIDATION ERROR: Calculated base price is invalid:', data.basePrice);
          // Reset invalid data
          data.totalPrice = null;
          data.basePrice = null;
          data.serviceFee = null;
        }
      } else if (data.totalPrice && !data.basePrice && !data.serviceFee) {
        // Last resort: estimate breakdown from total only
        const estimatedFeePercentage = 0.15; // Conservative 15% for Ticketmaster
        const estimatedBasePrice = data.totalPrice / (1 + estimatedFeePercentage);
        const estimatedFees = data.totalPrice - estimatedBasePrice;
        
        data.basePrice = Math.round(estimatedBasePrice * 100) / 100;
        data.serviceFee = Math.round(estimatedFees * 100) / 100;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        data.estimatedBreakdown = true;
        
        this.log('✅ Estimated Ticketmaster breakdown (fallback):', {
          totalPrice: data.totalPrice,
          estimatedBasePrice: data.basePrice,
          estimatedFees: data.serviceFee,
          feePercentage: data.feePercentage + '%'
        });
        
        return; // Early return
      }
      
      // PRIORITY 3: Look for separate base price and fees if available
      const ticketBasePricePatterns = [
        // Look for base ticket price without fees
        /(?:Ticket\s+Price|Base\s+Price)[^$]*\$?([\d,]+\.?\d*)/i,
        // Look for admission price
        /(?:Standard\s+Admission|General\s+Admission)[^$]*\$?([\d,]+\.?\d*)/i
      ];
      
      for (const pattern of ticketBasePricePatterns) {
        const match = pageText.match(pattern);
        if (match && !data.basePrice) {
          data.basePrice = parseFloat(match[1].replace(/,/g, ''));
          this.log('Found Ticketmaster base price:', data.basePrice, 'from pattern:', pattern.source);
          break;
        }
      }
      
      // Look for separate fees
      const ticketFeePatterns = [
        /Service\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
        /Processing\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
        /Order\s+Processing\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
        /Convenience\s+Fee[^$]*\$?([\d,]+\.?\d*)/i
      ];
      
      for (const pattern of ticketFeePatterns) {
        const match = pageText.match(pattern);
        if (match && !data.serviceFee) {
          data.serviceFee = parseFloat(match[1].replace(/,/g, ''));
          this.log('Found Ticketmaster service fee:', data.serviceFee, 'from pattern:', pattern.source);
          break;
        }
      }
      
      // Calculate missing values if we have some components
      if (data.basePrice && data.serviceFee && !data.totalPrice) {
        data.totalPrice = data.basePrice + data.serviceFee;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        this.log('✅ Calculated Ticketmaster total from base + fees:', data.totalPrice);
      }
      
      return; // Early return for Ticketmaster-specific extraction
    }

    // 🔧 FALLBACK: Original pricing patterns for other platforms
    // Enhanced Pattern 1: Look for TOTAL with price (including tax info)
    const totalPatterns = [
      /TOTAL[^$]*\$?([\d,]+\.?\d*)/i,
      /Total[^$]*\$?([\d,]+\.?\d*)/i,
      /total[^$]*\$?([\d,]+\.?\d*)/i,
      // Ticketmaster specific - "Order Total: $566.52"
      /Order\s+Total[^$]*\$?([\d,]+\.?\d*)/i,
      // Pattern for "Your Total $566.52"
      /Your\s+Total[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of totalPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.totalPrice = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found total price:', data.totalPrice, 'from pattern:', pattern.source);
        break;
      }
    }

    // Enhanced Pattern 2: Look for ticket base price - Ticketmaster specific patterns
    const ticketPatterns = [
      // NEW: Handle multiple quantity scenarios better - PRIORITIZE QUANTITY PATTERNS
      // Pattern: "Standard Admission: $25.00 x 2" (looking for base unit price, not total)
      /(?:Standard\s+Admission|Admission|General\s+Admission)[^$]*\$?([\d,]+\.?\d*)\s*x\s*(\d+)/i,
      // Pattern: "2 tickets: $441.00" or "Tickets (2): $441.00"  
      /(?:(\d+)\s+)?(?:tickets?|Tickets?)[^$]*\$?([\d,]+\.?\d*)/i,
      // Pattern: "Verified Resale Tickets: $65.00 x 2" → $130.00
      /(?:Verified\s+Resale\s+Tickets?|Tickets?)[:\s]*\$?([\d,]+\.?\d*)\s*x\s*(\d+)[^\$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Pattern for "Standard Admission (2): $441.00" (total amount for multiple tickets)
      /(?:Standard\s+Admission|Admission|General\s+Admission)(?:\s*\((\d+)\))?[^$]*\$?([\d,]+\.?\d*)/i,
      // Alternative: "$65.00 x 2" → capture total amount ($130.00)
      /\$?([\d,]+\.?\d*)\s*x\s*(\d+)[^\$]*\$?([\d,]+\.?\d*)/i,
      // Direct ticket price in right column - look for large amounts first
      /Tickets[^$]*\$?(1[\d,]{2,}\.?\d*)/i, // $100+ amounts for tickets
      // Ticketmaster format: "Main Concourse Standing Room Only" followed by price
      /(?:Main\s+Concourse|Standing\s+Room)[^$]*\$?([\d,]+\.?\d*)/i,
      // Generic ticket price patterns - but avoid small amounts (likely taxes/fees)
      /(?:Ticket|Entry)[^$]*\$?([\d,]{2,}\.?\d*)/i,
      // NEW: Look for patterns like "Seats: $441.00" or "Seating: $441.00"
      /(?:Seats?|Seating)[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of ticketPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        let price;
        let quantity = 1;
        
        // Enhanced logic to handle unit price vs total price correctly
        if (match[0].includes(' x ') && match[1] && match[2]) {
          // Pattern like "Standard Admission: $25.00 x 2" - match[1] is UNIT price, match[2] is quantity
          const unitPrice = parseFloat(match[1].replace(/,/g, ''));
          quantity = parseInt(match[2]);
          price = unitPrice * quantity; // Calculate total for base price
          
          this.log('Found unit price with quantity:', { 
            unitPrice: unitPrice, 
            quantity: quantity, 
            calculatedTotal: price,
            pattern: pattern.source
          });
        } else if (match[1] && !isNaN(match[1])) {
          // First capture group is quantity (e.g., "2 tickets: $441.00")
          quantity = parseInt(match[1]);
          price = parseFloat(match[2].replace(/,/g, ''));
        } else if (match[3] && !isNaN(match[3]) && match[4]) {
          // Pattern with multiplication (e.g., "$65.00 x 2 → $130.00")
          quantity = parseInt(match[3]);
          price = parseFloat(match[4].replace(/,/g, '')); // Use the total amount
        } else if (match[2] && !isNaN(match[2])) {
          // Simple price pattern
          price = parseFloat(match[2].replace(/,/g, ''));
          // Check if quantity was in parentheses like "Admission (2): $441.00"
          if (match[1] && !isNaN(match[1])) {
            quantity = parseInt(match[1]);
          }
        } else {
          // Fallback to first numeric match
          price = parseFloat(match[1].replace(/,/g, ''));
        }
        
        this.log('Price extraction details:', { 
          pattern: pattern.source, 
          rawPrice: price, 
          quantity: quantity, 
          match: match 
        });
        
        // Only accept reasonable ticket prices (> $10 and < total if we have it)
        // NEW: Also ensure the price is not equal to the total (to avoid double-counting)
        if (!data.basePrice && price > 10 && 
            (!data.totalPrice || price <= data.totalPrice) && 
            price !== data.totalPrice) {
          data.basePrice = price;
          // Store quantity for potential use in fee calculations
          data.ticketQuantity = quantity;
          this.log('Found base price:', data.basePrice, 'with quantity:', quantity);
          break;
        }
      }
    }

    // Enhanced Pattern 3: Look for service fees - more comprehensive
    const feePatterns = [
      /Service\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
      /Fees?[^$]*\$?([\d,]+\.?\d*)/i,
      /Processing[^$]*\$?([\d,]+\.?\d*)/i,
      /Convenience[^$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Ticketmaster specific fee patterns
      /Order\s+Processing\s+Fee[^$]*\$?([\d,]+\.?\d*)/i,
      /Service\s+Charge[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of feePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.serviceFee = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found service fee:', data.serviceFee);
        break;
      }
    }

    // Pattern 4: Look for tax separately
    const taxPatterns = [
      /Tax[^$]*\$?([\d,]+\.?\d*)/i,
      /tax[^$]*\$?([\d,]+\.?\d*)/i,
      // NEW: Sales tax patterns
      /Sales\s+Tax[^$]*\$?([\d,]+\.?\d*)/i
    ];

    for (const pattern of taxPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.tax = parseFloat(match[1].replace(/,/g, ''));
        this.log('Found tax:', data.tax);
        break;
      }
    }

    // Calculate fees properly
    if (data.totalPrice && data.basePrice) {
      data.feeAmount = data.totalPrice - data.basePrice;
      data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
      this.log('Calculated fees:', { amount: data.feeAmount, percentage: data.feePercentage });
    } else if (data.serviceFee && data.tax && data.totalPrice) {
      // If we have service fee and tax, calculate base price
      data.feeAmount = data.serviceFee + data.tax;
      data.basePrice = data.totalPrice - data.feeAmount;
      data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
      this.log('Calculated base price from fees:', { basePrice: data.basePrice, feeAmount: data.feeAmount, percentage: data.feePercentage });
    } else if (data.serviceFee && !data.basePrice && data.totalPrice) {
      // Fallback: estimate base price from service fee
      data.basePrice = data.totalPrice - data.serviceFee;
      data.feeAmount = data.serviceFee;
      data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
      this.log('Estimated base price from service fee:', data.basePrice);
    }
  }

  /**
   * Extract event title from text or page title
   * @param {Object} data - Data object to enhance
   * @param {string} pageText - Full page text
   */
  extractEventTitle(data, pageText) {
    // 🔧 STUBHUB-SPECIFIC TITLE EXTRACTION FIRST
    if (window.location.hostname.includes('stubhub.com')) {
      this.log('🎯 Using StubHub-specific title extraction');
      
      // 🎯 PRIORITY 1: Try page title first (most reliable for StubHub)
      const stubhubPageTitle = document.title;
      if (stubhubPageTitle && 
          !stubhubPageTitle.toLowerCase().includes('user agreement') &&
          !stubhubPageTitle.toLowerCase().includes('privacy notice') &&
          !stubhubPageTitle.toLowerCase().includes('cookie') &&
          !stubhubPageTitle.toLowerCase().includes('resell your tickets') &&
          stubhubPageTitle.includes('|')) {
        const titleParts = stubhubPageTitle.split('|');
        for (const part of titleParts) {
          const cleanPart = part.trim()
                               .replace(/^\d+:\d+/, '') // Remove timestamps
                               .replace(/left to complete.*$/i, '') // Remove countdown text
                               .trim();
          
          if (cleanPart.length > 5 && 
              !cleanPart.toLowerCase().includes('stubhub') &&
              !cleanPart.toLowerCase().includes('checkout') &&
              (cleanPart.includes(' at ') || cleanPart.includes(' vs ') || cleanPart.includes(' v '))) {
            data.title = cleanPart;
            this.log('✅ Extracted StubHub title from page title:', data.title);
            return;
          }
        }
      }

      // 🎯 PRIORITY 2: Look for specific StubHub DOM elements FIRST
      const stubhubSelectors = [
        // PRIORITY: Most specific event selectors first
        'h1[class*="event"]:not([class*="generic"]):not([class*="marketing"])', 
        '[data-testid="event-name"], [data-testid="event-title"]',
        '.event-name:not(.generic), .event-title:not(.generic)', 
        // Page header selectors (avoiding generic content)
        'h1:contains("Grupo"):not(:contains("Buy")):not(:contains("tickets"))',
        'h1:not(:contains("Buy sports")):not(:contains("concert and theater")):not(:contains("StubHub"))',
        // Fallback selectors with better validation
        '.event-header h1, .event-header h2',
        '.listing-title:not(:contains("Buy")), .listing-name:not(:contains("Buy"))',
        'h1:first-of-type:not(.site-title):not(.page-title)',
        '.title:not(.page-title):not(.site-title):not(:contains("Buy"))'
      ];
      
      for (const selector of stubhubSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent.trim()) {
            let title = element.textContent.trim()
                                          .replace(/^\d+:\d+/, '') // Remove timestamps
                                          .replace(/left to complete.*$/i, '') // Remove countdown
                                          .replace(/user agreement.*$/i, '') // Remove legal text
                                          .replace(/privacy notice.*$/i, '') // Remove legal text
                                          .replace(/cookie.*$/i, '') // Remove legal text
                                          .trim();
            
            // Enhanced validation to reject generic marketing content
            if (title.length > 5 && 
                !title.toLowerCase().includes('checkout') &&
                !title.toLowerCase().includes('purchase') &&
                !title.toLowerCase().includes('resell your tickets') &&
                !title.toLowerCase().includes('user agreement') &&
                !title.toLowerCase().includes('privacy notice') &&
                !title.toLowerCase().includes('buy sports') &&
                !title.toLowerCase().includes('concert and theater') &&
                !title.toLowerCase().includes('tickets on stubhub') &&
                !title.toLowerCase().includes('stubhub!') &&
                // Positive validation - must contain actual event-like content
                (title.match(/[A-Z][a-z]+\s+[A-Z][a-z]+/) || // Two capitalized words
                 title.includes(' at ') || title.includes(' vs ') || 
                                  title.includes('Grupo') || title.includes('Laberinto') ||
                 title.match(/\w+\s+\w+/) // At least two words
                 )) {
              data.title = title;
              this.log('✅ Extracted StubHub title from DOM selector:', data.title);
              return;
            } else {
              this.log('🚫 Rejected generic StubHub content:', title);
            }
          }
        } catch (error) {
          // Continue to next selector
        }
      }

      // 🎯 PRIORITY 3: Enhanced patterns with better legal text filtering
      const stubhubTitlePatterns = [
        // Look for event name in the format "Royals at Padres" or "Event Name" 
        /([A-Z][a-zA-Z\s&'.-]{2,50})\s+(?:at|vs\.?|v\.?)\s+([A-Z][a-zA-Z\s&'.-]{2,50})/i,
        // Look for single event name followed by date/venue info
        /^([A-Z][a-zA-Z\s&'.-]{3,60})\s+(?:\d{2}\s+\w{3}|\w{3}\s+\d{2}|Fri|Sat|Sun|Mon|Tue|Wed|Thu)/i,
        // Look for event in meta tags or page title
        /(?:event[:\s]+|concert[:\s]+|show[:\s]+)([A-Z][a-zA-Z\s&'.-]{3,50})/i
      ];
      
      // Enhanced text filtering to exclude legal content
      const filteredPageText = pageText
        .replace(/You can resell your tickets.*?Notice/gi, '') // Remove legal section
        .replace(/User Agreement.*?Notice/gi, '') // Remove legal section
        .replace(/Privacy Notice.*?$/gi, '') // Remove privacy text
        .replace(/Cookie.*?Notice/gi, '') // Remove cookie text
        .replace(/Terms.*?Conditions/gi, '') // Remove terms text
        .trim();
      
      // First try filtered page text for event patterns
      for (const pattern of stubhubTitlePatterns) {
        const match = filteredPageText.match(pattern);
        if (match) {
          let eventTitle = match[1];
          if (match[2]) {
            // "Team A at Team B" format
            eventTitle = `${match[1]} at ${match[2]}`;
          }
          
          // Clean up and validate
          eventTitle = eventTitle.trim()
                                .replace(/\s+/g, ' ')
                                .replace(/^\d+:\d+/, '') // Remove timestamps
                                .trim();
          
          if (eventTitle.length > 5 && 
              !eventTitle.toLowerCase().includes('left to complete') &&
              !eventTitle.toLowerCase().includes('checkout') &&
              !eventTitle.toLowerCase().includes('purchase') &&
              !eventTitle.toLowerCase().includes('resell your tickets') &&
              !eventTitle.toLowerCase().includes('user agreement') &&
              !eventTitle.toLowerCase().includes('privacy notice')) {
            data.title = eventTitle;
            this.log('✅ Extracted StubHub title from filtered pattern:', data.title);
            return;
          }
        }
      }
      
      // 🎯 PRIORITY 4: Try cleaned page title as fallback
      if (stubhubPageTitle) {
        let cleanTitle = stubhubPageTitle
          .replace(/You can resell.*$/gi, '') // Remove legal text
          .replace(/User Agreement.*$/gi, '') // Remove legal text
          .replace(/Privacy Notice.*$/gi, '') // Remove legal text
          .replace(/Cookie.*$/gi, '') // Remove legal text
          .split('|')[0] // Take first part before pipe
          .replace(/^\d+:\d+/, '') // Remove timestamps
          .replace(/left to complete.*$/i, '') // Remove countdown text
          .trim();
        
        if (cleanTitle.length > 5 && 
            !cleanTitle.toLowerCase().includes('stubhub') &&
            !cleanTitle.toLowerCase().includes('checkout') &&
            !cleanTitle.toLowerCase().includes('resell') &&
            !cleanTitle.toLowerCase().includes('agreement')) {
          data.title = cleanTitle;
          this.log('✅ Extracted StubHub title from cleaned page title:', data.title);
          return;
        }
      }
      
      // 🎯 PRIORITY 5: Extract venue info for title if patterns fail
      const venueMatch = pageText.match(/([A-Z][a-zA-Z\s&'.-]+(?:Park|Arena|Stadium|Center|Theatre|Theater|Complex))[,\s-]+([A-Za-z\s,]+)/i);
      if (venueMatch) {
        data.title = `Event at ${venueMatch[1].trim()}`;
        this.log('✅ Using StubHub venue-based title:', data.title);
        return;
      }
      
      // Last resort: Use a generic event name with venue info if available
      if (data.venue && data.venue !== 'concert and theater') {
        data.title = `Event at ${data.venue}`;
        this.log('Using fallback StubHub title with venue:', data.title);
        return;
      }
      
      // Final fallback for StubHub
      data.title = 'StubHub Event';
      this.log('Using final fallback StubHub title');
      return;
    }



    // 🎯 TICKETMASTER-SPECIFIC TITLE EXTRACTION WITH STUBHUB SOLUTIONS APPLIED
    if (window.location.hostname.includes('ticketmaster.com')) {
      this.log('🎯 Using enhanced Ticketmaster-specific title extraction with StubHub solutions');
      
      // Enhanced Ticketmaster text cleaning function (based on StubHub success)
      const cleanTicketmasterText = (text) => {
        if (!text) return '';
        
        // Apply StubHub-proven filtering techniques to Ticketmaster
        const cleanedText = text
          .replace(/\s*[-|]\s*Ticketmaster[^.]*$/i, '') // Remove "- Ticketmaster" and everything after
          .replace(/Ticketmaster\s*[-|]\s*/i, '') // Remove "Ticketmaster -" at start
          .replace(/\s*[-|]\s*Buy\s+Tickets?[^.]*$/i, '') // Remove "- Buy Tickets" etc
          .replace(/\s*[-|]\s*Official\s+Tickets?[^.]*$/i, '') // Remove "- Official Tickets"
          .replace(/\s*[-|]\s*Checkout[^.]*$/i, '') // Remove "- Checkout" etc
          .replace(/Credit\s+card/gi, '') // Remove "Credit card" text
          .replace(/Customer\s+protected/gi, '') // Remove "Customer protected" text  
          .replace(/Another\s+customer\s+protected/gi, '') // Remove "Another customer protected"
          .replace(/ticket\s+purchase/gi, '') // Remove "ticket purchase"
          .replace(/\ba\s+minute\s+ago\b/gi, '') // Remove "a minute ago"
          .replace(/\bNo\s+Ticketmaster\b/gi, '') // Remove "No Ticketmaster"
          .replace(/\bAnother\s+/gi, '') // Remove "Another" 
          // CRITICAL: Resale ticket text filtering (based on your console output)
          .replace(/fans?\s+protected\s+their\s+tickets?\s+in\s+the\s+last/gi, '') // Remove "fans protected their tickets in the last"
          .replace(/Mobile\s+Entry\s+FREE\s+Tickets?\s+Available/gi, '') // Remove "Mobile Entry FREE Tickets Available"
          .replace(/by\s+Wed\s+Jul/gi, '') // Remove "by Wed Jul" date text
          .replace(/Tickets?\s+Available\s+by/gi, '') // Remove "Tickets Available by"
          .replace(/Mobile\s+Entry/gi, '') // Remove "Mobile Entry"
          .replace(/FREE\s+Tickets?/gi, '') // Remove "FREE Tickets"
          .replace(/\bFREE\b/gi, '') // Remove standalone "FREE"
          .replace(/\bprotected\s+their\s+tickets?\b/gi, '') // Remove "protected their tickets"
          .replace(/\bin\s+the\s+last\b/gi, '') // Remove "in the last"
          .replace(/\s*\|\s*$/, '') // Remove trailing pipe
          .replace(/\s+/g, ' ') // Normalize whitespace
                   // NEW: Additional Ticketmaster-specific filters (based on console output)
         .replace(/\b(?:Checkout|Delivery|Parking|Payment|Event Extras|Ticket Insurance|Ticket Information|Privacy Preference Center)\b/gi, '')
         .replace(/\b(?:SELECTION REQUIRED|Please complete|SELECTION REQUIR)\b/gi, '')
         // CRITICAL: Timer countdown handling (like StubHub)
         .replace(/\d{1,2}:\d{2}\s+left/gi, '') // Remove "07:06 left" countdown
         .replace(/^\d{1,2}:\d{2}/, '') // Remove timestamps at start "07:06"
         .replace(/left to complete.*$/i, '') // Remove "left to complete your order"
         .replace(/time remaining.*$/i, '') // Remove "time remaining" text
         .replace(/expires in.*$/i, '') // Remove "expires in X minutes"
          .trim();
        
        return cleanedText;
      };

      // 🎯 PRIORITY 1: Enhanced DOM Element Search (Apply StubHub's priority system)
      const ticketmasterSelectors = [
        // PRIORITY: Target elements that contain real event names (like h2[5] from console)
        'h2:not(:contains("Checkout")):not(:contains("Delivery")):not(:contains("Parking")):not(:contains("Payment"))',
        'h1:not(:contains("Checkout")):not(:contains("Delivery")):not(:contains("Parking"))',
        // Specific event selectors
        '[data-testid="event-name"], [data-testid="event-title"]',
        '.event-name:not(.generic), .event-title:not(.generic)',
        // Meta tag selectors 
        'meta[property="og:title"]',
        'meta[name="title"]',
        // Fallback heading selectors with negative filters
        'h3:not(:contains("Checkout")):not(:contains("REQUIRED"))',
        'h4:not(:contains("Checkout")):not(:contains("REQUIRED"))'
      ];
      
      let bestTitle = null;
      let bestScore = -1;
      
      // Score-based selection (StubHub approach)
      for (const selector of ticketmasterSelectors) {
        try {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            let text;
            if (element.tagName === 'META') {
              text = element.content?.trim();
            } else {
              text = element.textContent?.trim();
            }
            
            if (text && text.length > 3) {
              // Clean the text using enhanced function
              const cleanedText = cleanTicketmasterText(text);
              
              if (!cleanedText || cleanedText.length < 3) continue;
              
              // Score the title based on quality indicators (StubHub scoring system)
              let score = 0;
              
              // Positive indicators
              if (cleanedText.match(/[A-Z][a-z]/)) score += 10;           // Proper capitalization
              if (cleanedText.includes(' ')) score += 5;                 // Multiple words
              if (cleanedText.match(/^[A-Za-z0-9\s\-&'\.™®]+$/)) score += 5; // Clean text (allow ™)
              if (cleanedText.length > 10 && cleanedText.length < 80) score += 5; // Good length
              if (cleanedText.includes('™') || cleanedText.includes('®')) score += 5; // Trademark indicates real event
              if (cleanedText.match(/(?:Live|Show|Concert|Tour|Monster|Trucks|Wheels)/i)) score += 10; // Event keywords
              
              // SPECIAL: Bonus for this specific event format
              if (cleanedText.includes('Hot Wheels') || cleanedText.includes('Monster Trucks')) score += 20;
              if (cleanedText.includes('Live') && cleanedText.includes('Glow')) score += 15;
              
              // Negative indicators (subtract from score)
              if (cleanedText.toLowerCase().includes('checkout')) score -= 50;
              if (cleanedText.toLowerCase().includes('delivery')) score -= 50;
              if (cleanedText.toLowerCase().includes('parking')) score -= 50;
              if (cleanedText.toLowerCase().includes('payment')) score -= 50;
              if (cleanedText.toLowerCase().includes('required')) score -= 40;
              if (cleanedText.toLowerCase().includes('complete')) score -= 30;
              if (cleanedText.toLowerCase().includes('ticketmaster')) score -= 20;
              // CRITICAL: Heavy penalties for resale/marketing text (based on your console output)
              if (cleanedText.toLowerCase().includes('fans protected')) score -= 100;
              if (cleanedText.toLowerCase().includes('mobile entry')) score -= 100;
              if (cleanedText.toLowerCase().includes('free tickets')) score -= 100;
              if (cleanedText.toLowerCase().includes('available by')) score -= 100;
              if (cleanedText.toLowerCase().includes('protected their tickets')) score -= 100;
              if (cleanedText.toLowerCase().includes('in the last')) score -= 100;
              if (cleanedText.toLowerCase().includes('wed jul')) score -= 80;
              if (cleanedText.match(/^(free|mobile|entry|available|protected)$/i)) score -= 80; // Single marketing words
              if (cleanedText.includes('$') || cleanedText.includes('USD')) score -= 20; // Price text
              if (cleanedText.match(/^\d+$/)) score -= 20;                // Just numbers
              if (cleanedText.length < 5) score -= 10;                   // Too short
              if (cleanedText.length > 100) score -= 10;                 // Too long
              
              this.log('Ticketmaster title candidate:', { 
                text: cleanedText, 
                score, 
                selector,
                element: element.tagName + (element.className ? '.' + element.className : '')
              });
              
              if (score > bestScore) {
                bestScore = score;
                bestTitle = cleanedText;
              }
            }
          }
        } catch (error) {
          // Continue with other selectors
        }
      }
      
      if (bestTitle && bestScore > 5) {
        data.title = bestTitle;
        this.log('✅ Extracted Ticketmaster title from enhanced DOM search:', data.title, 'Score:', bestScore);
        return;
      }

      // 🎯 PRIORITY 2: EDP URL Parameter Extraction (Enhanced)
      const url = window.location.href;
      const edpMatch = url.match(/edp=([^&]+)/);
      if (edpMatch) {
        try {
          const decodedEdp = decodeURIComponent(edpMatch[1]);
          this.log('Decoded EDP URL for title extraction:', decodedEdp);
          
          // Enhanced patterns for various event types (based on console EDP format)
          const eventPatterns = [
            // NEW: Pattern for "hot-wheels-monster-trucks-live-glowNfire-palm-desert-california-06-28-2025"
            /\/([^\/]+)-(?:palm-desert|arlington|texas|new-york|california|florida|chicago|[a-z-]+-[a-z-]+)-\d{2}-\d{2}-\d{4}/i,
            // Pattern: /george-lopez-san-diego-california-06-14-2025/event/
            /\/([^\/]+)-(?:san-diego|arlington|texas|new-york|california|florida|chicago|[a-z]+-[a-z]+|[a-z]{2})-\d{2}-\d{2}-\d{4}/i,
            // Pattern: /shakira-las-mujeres-ya-no-lloran-arlington/
            /\/([^\/]+)-(?:arlington|texas|new-york|california|florida|chicago|inglewood|los-angeles)/i,
            // Pattern: /artist-event-name-tickets/
            /\/([^\/]+)-(?:tickets|concert|tour|events?)-/i,
            // Pattern: just artist name before location
            /\/([a-z-]+?)(?:-[a-z]{2,})?-\d{2}-\d{2}-\d{4}/i
          ];
          
          for (const pattern of eventPatterns) {
            const eventMatch = decodedEdp.match(pattern);
            if (eventMatch) {
              let eventName = eventMatch[1];
              // Clean up the event name (handle special cases like "glowNfire")
              eventName = eventName.replace(/-/g, ' ')
                                   .replace(/\bglowNfire\b/i, 'Glow-N-Fire') // Fix special formatting
                                   .replace(/\b\w/g, l => l.toUpperCase())
                                   .replace(/\s+/g, ' ')
                                   .trim();
              
              // Skip if it's too generic or location-like
              if (eventName.length > 3 && !eventName.match(/^(tickets?|events?|concert|tour|www|https?)$/i)) {
                data.title = eventName;
                this.log('✅ Extracted title from Ticketmaster EDP URL:', data.title);
                return;
              }
            }
          }
          
          // NEW: Fallback - try to extract the full event name from a longer URL segment
          const fullEventMatch = decodedEdp.match(/\/([^\/]+)-[a-z-]+-[a-z-]+-\d{2}-\d{2}-\d{4}/i);
          if (fullEventMatch) {
            let fullEventName = fullEventMatch[1];
            // Handle compound event names like "hot-wheels-monster-trucks-live-glowNfire"
            fullEventName = fullEventName.replace(/-/g, ' ')
                                       .replace(/\bglowNfire\b/i, 'Glow-N-Fire') // Fix special formatting
                                       .replace(/\b\w/g, l => l.toUpperCase())
                                       .replace(/\s+/g, ' ')
                                       .trim();
            
            if (fullEventName.length > 5) {
              data.title = fullEventName;
              this.log('✅ Extracted full event title from EDP URL:', data.title);
              return;
            }
          }
        } catch (error) {
          this.log('Failed to decode EDP parameter:', error.message);
        }
      }

      // 🎯 PRIORITY 3: Enhanced Page Title Extraction  
      const pageTitle = document.title;
      if (pageTitle && !pageTitle.toLowerCase().includes('checkout')) {
        // Clean up title - remove common separators and platform names
        let titleParts = pageTitle.split('|')[0].split('::')[0].trim();
        titleParts = cleanTicketmasterText(titleParts);
        
        if (titleParts && titleParts.length < 100 && titleParts.length > 3) { // Reasonable title length
          data.title = titleParts;
          this.log('✅ Extracted title from enhanced page title:', data.title);
          return;
        }
      }

      // 🎯 PRIORITY 4: Enhanced Page Text Pattern Search (StubHub approach)
      // Enhanced text filtering to exclude checkout content
      const filteredPageText = pageText
        .replace(/(?:Checkout|Delivery|Parking|Payment|Event Extras|Ticket Insurance|Ticket Information|Privacy Preference Center).*?(?=\n|$)/gi, '') // Remove checkout sections
        .replace(/(?:SELECTION REQUIRED|Please complete|SELECTION REQUIR).*?(?=\n|$)/gi, '') // Remove selection prompts
        .replace(/(?:To access your tickets|VIP Upgrade|Standard Ticket).*?(?=\n|$)/gi, '') // Remove ticket info
        .trim();
      
      // Look for event name patterns in cleaned text
      const ticketmasterTitlePatterns = [
        // Look for event names that contain trademark symbols (high confidence)
        /([A-Z][a-zA-Z\s&'.-™®]{5,80}™[a-zA-Z\s&'.-™®]*)/i,
        // Look for "Live" events (common format)
        /([A-Z][a-zA-Z\s&'.-]{3,50}\s+Live\s+[A-Z][a-zA-Z\s&'.-]{3,30})/i,
        // Look for "Monster" events (specific to this example)
        /([A-Z][a-zA-Z\s&'.-]*Monster[a-zA-Z\s&'.-]*)/i,
        // Generic event patterns
        /([A-Z][a-zA-Z\s&'.-]{5,60})\s+(?:\d{1,2}:\d{2}|\d{1,2}\s+[A-Za-z]{3})/i
      ];
      
      for (const pattern of ticketmasterTitlePatterns) {
        const match = filteredPageText.match(pattern);
        if (match) {
          let eventTitle = match[1].trim();
          eventTitle = cleanTicketmasterText(eventTitle);
          
          if (eventTitle.length > 5 && 
              !eventTitle.toLowerCase().includes('checkout') &&
              !eventTitle.toLowerCase().includes('purchase') &&
              !eventTitle.toLowerCase().includes('required') &&
              !eventTitle.toLowerCase().includes('complete')) {
            data.title = eventTitle;
            this.log('✅ Extracted Ticketmaster title from enhanced pattern:', data.title);
            return;
          }
        }
      }

      // 🎯 FINAL FALLBACK: If no title found, try to extract from URL one more time
      if (!data.title) {
        const url = window.location.href;
        const edpMatch = url.match(/edp=([^&]+)/);
        if (edpMatch) {
          try {
            const decodedEdp = decodeURIComponent(edpMatch[1]);
            // Try to extract any event name from URL path
            const pathMatch = decodedEdp.match(/\/([^\/]+)-[a-z-]+-\d{2}-\d{2}-\d{4}/i);
            if (pathMatch) {
              let eventName = pathMatch[1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
              if (eventName.length > 3 && !eventName.match(/^(www|https?|tickets?)$/i)) {
                data.title = eventName;
                this.log('✅ Extracted Ticketmaster title from URL fallback:', data.title);
                return;
              }
            }
          } catch (error) {
            this.log('URL fallback extraction failed:', error.message);
          }
        }
      }

      this.log('🔍 Ticketmaster enhanced extraction completed, no suitable title found');
    }

    // LEGACY: Original implementation for other platforms
    // Enhanced Ticketmaster text cleaning function
    const cleanTicketmasterText = (text) => {
      if (!text) return '';
      
      // Remove common Ticketmaster UI elements and extraneous text
      const cleanedText = text
        .replace(/\s*[-|]\s*Ticketmaster[^.]*$/i, '') // Remove "- Ticketmaster" and everything after
        .replace(/Ticketmaster\s*[-|]\s*/i, '') // Remove "Ticketmaster -" at start
        .replace(/\s*[-|]\s*Buy\s+Tickets?[^.]*$/i, '') // Remove "- Buy Tickets" etc
        .replace(/\s*[-|]\s*Official\s+Tickets?[^.]*$/i, '') // Remove "- Official Tickets"
        .replace(/\s*[-|]\s*Checkout[^.]*$/i, '') // Remove "- Checkout" etc
        .replace(/Credit\s+card/gi, '') // Remove "Credit card" text
        .replace(/Customer\s+protected/gi, '') // Remove "Customer protected" text  
        .replace(/Another\s+customer\s+protected/gi, '') // Remove "Another customer protected"
        .replace(/ticket\s+purchase/gi, '') // Remove "ticket purchase"
        .replace(/\ba\s+minute\s+ago\b/gi, '') // Remove "a minute ago"
        .replace(/\bNo\s+Ticketmaster\b/gi, '') // Remove "No Ticketmaster"
        .replace(/\bSan\s+Diego\s+Civic\s+Theatre\b/gi, '') // Remove venue when it appears in title
        .replace(/\bAnother\s+/gi, '') // Remove "Another" 
        .replace(/\s*\|\s*$/, '') // Remove trailing pipe
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();
      
      return cleanedText;
    };

    // For Ticketmaster, try to extract from the edp parameter in URL first
    if (window.location.hostname.includes('ticketmaster.com')) {
      const url = window.location.href;
      const edpMatch = url.match(/edp=([^&]+)/);
      if (edpMatch) {
        try {
          const decodedEdp = decodeURIComponent(edpMatch[1]);
          this.log('Decoded EDP URL for title extraction:', decodedEdp);
          
          // Enhanced patterns for various event types
          const eventPatterns = [
            // NEW: Pattern for "red-bull-dance-your-style-world-inglewood-california-10-11-2025"
            /\/([^\/]+)-(?:[a-z-]+-[a-z-]+)-\d{2}-\d{2}-\d{4}/i,
            // Pattern: /george-lopez-san-diego-california-06-14-2025/event/
            /\/([^\/]+)-(?:san-diego|arlington|texas|new-york|california|florida|chicago|[a-z]+-[a-z]+|[a-z]{2})-\d{2}-\d{2}-\d{4}/i,
            // Pattern: /shakira-las-mujeres-ya-no-lloran-arlington/
            /\/([^\/]+)-(?:arlington|texas|new-york|california|florida|chicago|inglewood|los-angeles)/i,
            // Pattern: /artist-event-name-tickets/
            /\/([^\/]+)-(?:tickets|concert|tour|events?)-/i,
            // Pattern: just artist name before location
            /\/([a-z-]+?)(?:-[a-z]{2,})?-\d{2}-\d{2}-\d{4}/i
          ];
          
          for (const pattern of eventPatterns) {
            const eventMatch = decodedEdp.match(pattern);
            if (eventMatch) {
              let eventName = eventMatch[1];
              // Clean up the event name
              eventName = eventName.replace(/-/g, ' ')
                                   .replace(/\b\w/g, l => l.toUpperCase())
                                   .replace(/\s+/g, ' ')
                                   .trim();
              
              // Skip if it's too generic or location-like
              if (eventName.length > 3 && !eventName.match(/^(tickets?|events?|concert|tour|www|https?)$/i)) {
                data.title = eventName;
                this.log('Extracted title from Ticketmaster EDP URL:', data.title);
                return;
              }
            }
          }
          
          // NEW: Fallback - try to extract the full event name from a longer URL segment
          const fullEventMatch = decodedEdp.match(/\/([^\/]+)-[a-z-]+-[a-z-]+-\d{2}-\d{2}-\d{4}/i);
          if (fullEventMatch) {
            let fullEventName = fullEventMatch[1];
            // Handle compound event names like "red-bull-dance-your-style-world"
            fullEventName = fullEventName.replace(/-/g, ' ')
                                       .replace(/\b\w/g, l => l.toUpperCase())
                                       .replace(/\s+/g, ' ')
                                       .trim();
            
            if (fullEventName.length > 5) {
              data.title = fullEventName;
              this.log('Extracted full event title from EDP URL:', data.title);
              return;
            }
          }
        } catch (error) {
          this.log('Failed to decode EDP parameter:', error.message);
        }
      }
    }

    // Try page title first with enhanced cleaning
    const pageTitle = document.title;
    if (pageTitle && !pageTitle.toLowerCase().includes('checkout')) {
      // Clean up title - remove common separators and platform names
      let titleParts = pageTitle.split('|')[0].split('::')[0].trim();
      titleParts = cleanTicketmasterText(titleParts);
      
      if (titleParts && titleParts.length < 100 && titleParts.length > 3) { // Reasonable title length
        data.title = titleParts;
        this.log('Extracted title from page title:', data.title);
        return;
      }
    }

    // Try common heading selectors with enhanced cleaning
    const headingSelectors = ['h1', 'h2', '.event-title', '.title', '[data-testid="event-title"]'];
    for (const selector of headingSelectors) {
      try {
        const element = document.querySelector(selector);
        if (element && element.textContent.trim()) {
          let title = element.textContent.trim();
          title = cleanTicketmasterText(title);
          
          if (title.length < 100 && title.length > 3 && 
              !title.toLowerCase().includes('checkout')) {
            data.title = title;
            this.log('Extracted title from heading:', data.title);
            return;
          }
        }
      } catch (error) {
        // Continue to next selector
      }
    }

    // Look for event information in meta tags with cleaning
    const metaSelectors = [
      'meta[property="og:title"]',
      'meta[name="title"]',
      'meta[property="event:title"]'
    ];
    
    for (const selector of metaSelectors) {
      try {
        const metaElement = document.querySelector(selector);
        if (metaElement && metaElement.content) {
          let title = metaElement.content.trim();
          title = cleanTicketmasterText(title);
          
          if (title.length < 100 && title.length > 3 && 
              !title.toLowerCase().includes('checkout')) {
            data.title = title;
            this.log('Extracted title from meta tag:', data.title);
            return;
          }
        }
      } catch (error) {
        // Continue to next selector
      }
    }

    // Try to extract from page text using artist name patterns
    if (window.location.hostname.includes('ticketmaster.com')) {
      // Look for artist names in the page text that appear before common Ticketmaster phrases
      const artistPatterns = [
        // Look for artist name before "tickets" or "concert"
        /([A-Z][a-zA-Z\s&'.-]{2,40}?)\s+(?:tickets|concert|tour|show)/i,
        // Look for artist name in event context
        /(?:Event|Artist|Performer)[:\s]+([A-Z][a-zA-Z\s&'.-]{2,40})/i
      ];
      
      for (const pattern of artistPatterns) {
        const match = pageText.match(pattern);
        if (match) {
          let artistName = match[1].trim();
          artistName = cleanTicketmasterText(artistName);
          
          if (artistName.length > 3 && artistName.length < 60 && 
              !artistName.match(/^(checkout|ticketmaster|credit|customer|protected|another|ticket|purchase|minute|ago)$/i)) {
            data.title = artistName;
            this.log('Extracted title from page text pattern:', data.title);
            return;
          }
        }
      }
    }

    // Fallback: Try to extract from URL
    const url = window.location.href;
    const artistMatch = url.match(/\/([a-zA-Z-]+)-(?:tickets|concert|tour|events?)-/i);
    if (artistMatch) {
      let artistName = artistMatch[1].replace(/-/g, ' ')
                                    .replace(/\b\w/g, l => l.toUpperCase());
      if (artistName.length > 2) {
        data.title = artistName;
        this.log('Extracted title from URL fallback:', data.title);
        return;
      }
    }

    // Final fallback: Use platform name
    data.title = 'Unknown Event';
    this.log('Using fallback title:', data.title);
  }

  /**
   * Extract venue from text patterns and URL
   * @param {Object} data - Data object to enhance  
   * @param {string} pageText - Full page text
   */
  extractVenue(data, pageText) {
    // 🎯 STUBHUB-SPECIFIC VENUE EXTRACTION FIRST
    if (window.location.hostname.includes('stubhub.com')) {
      this.log('🎯 Using StubHub-specific venue extraction');
      
      // StubHub patterns: "Petco Park - Complex, San Diego, California, USA"
      const stubhubVenuePatterns = [
        // PRIORITY: More complete venue patterns for StubHub
        // Pattern: "Spotlight 29 Casino - Complex, Coachella, CA, USA"
        /((?:Spotlight\s+\d+\s+)?[A-Z][a-zA-Z\s&'.\-\d]+(?:Park|Arena|Stadium|Center|Centre|Theatre|Theater|Complex|Field|Ballpark|Coliseum|Casino))[,\s-]+([A-Za-z\s,]+(?:USA|US)?)/i,
        // Pattern: Just the venue name with numbers: "Spotlight 29 Casino - Complex"  
        /((?:Spotlight\s+\d+\s+)?[A-Z][a-zA-Z\s&'.\-\d]+(?:Park|Arena|Stadium|Center|Centre|Theatre|Theater|Complex|Field|Ballpark|Coliseum|Casino))/i,
        // Venue with location: "Petco Park - Complex, San Diego, California, USA"
        /([A-Z][a-zA-Z\s&'.\-\d]+(?:Park|Arena|Stadium|Center|Centre|Theatre|Theater|Complex|Field|Ballpark|Coliseum))[,\s-]+([A-Za-z\s,]+(?:USA|US)?)/i,
        // Simple venue: "Petco Park"
        /([A-Z][a-zA-Z\s&'.\-\d]+(?:Park|Arena|Stadium|Center|Centre|Theatre|Theater|Complex|Field|Ballpark|Coliseum))/i,
        // Venue in format: "at Venue Name"
        /\bat\s+([A-Z][a-zA-Z\s&'.\-\d]+(?:Park|Arena|Stadium|Center|Centre|Theatre|Theater|Complex|Field|Ballpark|Coliseum)[^,\n]*)/i
      ];
      
      for (const pattern of stubhubVenuePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          let venue = match[1].trim();
          
          // Clean up venue name but preserve important parts like numbers
          venue = venue.replace(/\s+/g, ' ')
                      .replace(/\s*-\s*$/, '') // Remove trailing dash
                      .trim();
          
          if (venue.length > 3 && venue.length < 100 && 
              !venue.toLowerCase().includes('stubhub') &&
              !venue.toLowerCase().includes('checkout') &&
              !venue.toLowerCase().includes('buy sports') &&
              !venue.toLowerCase().includes('concert and theater')) {
            data.venue = venue;
            this.log('✅ Extracted StubHub venue:', data.venue);
            return;
          }
        }
      }
      
      // Enhanced fallback: try to find venue in DOM elements
      const stubhubVenueSelectors = [
        '[data-testid*="venue"]',
        '.venue-name, .venue-info', 
        '.event-location, .location',
        'h2:contains("Casino"):not(:contains("Buy"))',
        'h3:contains("Casino"):not(:contains("Buy"))',
        '*:contains("Spotlight"):not(:contains("Buy")):not(:contains("tickets"))'
      ];
      
      for (const selector of stubhubVenueSelectors) {
        try {
          const element = document.querySelector(selector);
          if (element && element.textContent.trim()) {
            let venue = element.textContent.trim()
                                          .replace(/\s+/g, ' ')
                                          .trim();
            
            if (venue.length > 3 && venue.length < 100 && 
                !venue.toLowerCase().includes('stubhub') &&
                !venue.toLowerCase().includes('checkout') &&
                (venue.includes('Casino') || venue.includes('Complex') || 
                 venue.includes('Spotlight') || venue.includes('Arena') ||
                 venue.includes('Stadium') || venue.includes('Theater'))) {
              data.venue = venue;
              this.log('✅ Extracted StubHub venue from DOM:', data.venue);
              return;
            }
          }
        } catch (error) {
          // Continue to next selector
        }
      }
      
      // Fallback: Generic "concert and theater" -> try to get something better
      if (!data.venue || data.venue === 'concert and theater') {
        data.venue = 'StubHub Event Venue';
        this.log('Using StubHub fallback venue');
      }
      return;
    }



    // Enhanced Ticketmaster venue cleaning function (applying StubHub solutions)
    const cleanVenueText = (text) => {
      if (!text) return '';
      
      return text
        .replace(/\s*[-|]\s*Ticketmaster[^.]*$/i, '') // Remove "- Ticketmaster" and everything after
        .replace(/Ticketmaster\s*[-|]\s*/i, '') // Remove "Ticketmaster -" at start
        .replace(/\bTicketmaster\b/gi, '') // Remove standalone "Ticketmaster"
        // NEW: Additional cleaning based on console output analysis
        .replace(/\b(?:Checkout|Delivery|Parking|Payment|Event Extras|Ticket Insurance)\b/gi, '') // Remove checkout content
        .replace(/\b(?:SELECTION REQUIRED|Please complete)\b/gi, '') // Remove selection prompts
        // CRITICAL: Resale ticket venue text filtering (based on your console output)
        .replace(/Mobile\s+Entry\s+FREE\s+Tickets?\s+Available\s+by\s+Wed\s+Jul/gi, '') // Remove "Mobile Entry FREE Tickets Available by Wed Jul"
        .replace(/Mobile\s+Entry\s+FREE\s+Tickets?\s+Available/gi, '') // Remove "Mobile Entry FREE Tickets Available"
        .replace(/FREE\s+Tickets?\s+Available\s+by/gi, '') // Remove "FREE Tickets Available by"
        .replace(/Mobile\s+Entry/gi, '') // Remove "Mobile Entry"
        .replace(/FREE\s+Tickets?/gi, '') // Remove "FREE Tickets"
        .replace(/\bFREE\b/gi, '') // Remove standalone "FREE"
        .replace(/Available\s+by\s+\w+\s+\w+/gi, '') // Remove "Available by Wed Jul"
        .replace(/by\s+Wed\s+Jul/gi, '') // Remove "by Wed Jul"
        .replace(/\bAvailable\b/gi, '') // Remove "Available"
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();
    };

    // 🎯 ENHANCED TICKETMASTER VENUE EXTRACTION (Apply StubHub solutions)
    if (window.location.hostname.includes('ticketmaster.com')) {
      this.log('🎯 Using enhanced Ticketmaster venue extraction with StubHub solutions');
      
      // PRIORITY 1: Extract venue from EDP URL parameter (most reliable)
      const url = window.location.href;
      const edpMatch = url.match(/edp=([^&]+)/);
      if (edpMatch) {
        try {
          const decodedEdp = decodeURIComponent(edpMatch[1]);
          this.log('Decoded EDP URL for venue extraction:', decodedEdp);
          
          // Enhanced venue patterns from EDP URL
          // Example: "/hot-wheels-monster-trucks-live-glowNfire-palm-desert-california-06-28-2025/event/"
          const venueLocationPatterns = [
            // Pattern: Extract location from URL structure
            /\/[^\/]+-([a-z-]+-[a-z-]+)-\d{2}-\d{2}-\d{4}/i, // "palm-desert-california"
            /\/[^\/]+-([a-z-]+)-\d{2}-\d{2}-\d{4}/i // "california"
          ];
          
          for (const pattern of venueLocationPatterns) {
            const locationMatch = decodedEdp.match(pattern);
            if (locationMatch) {
              let location = locationMatch[1];
              // Convert "palm-desert-california" to "Palm Desert, California"
              location = location.replace(/-/g, ' ')
                                .replace(/\b\w/g, l => l.toUpperCase())
                                .replace(/\s+(California|Texas|New York|Florida|Arizona|Nevada|Colorado|Michigan|Ohio|Pennsylvania|Georgia|North Carolina|Virginia|Washington|Oregon|Alabama|Tennessee|Louisiana|Kentucky|Indiana|Missouri|Wisconsin|Minnesota|Iowa|Kansas|Nebraska|Arkansas|Mississippi|Oklahoma|South Carolina|West Virginia|Maryland|Delaware|New Hampshire|Vermont|Maine|Connecticut|Rhode Island|Massachusetts|New Jersey|Hawaii|Alaska|Utah|Montana|Wyoming|North Dakota|South Dakota|Idaho)$/i, ', $1');
              
              // Look for venue keywords in page text near this location
              const venuePatterns = [
                new RegExp(`([A-Za-z\\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\\s&'.-]*)\\s*[,\\s]*${location.split(',')[0]}`, 'i'),
                new RegExp(`(Acrisure Arena)[,\\s]*${location.split(',')[0]}`, 'i'), // Specific to console output
                new RegExp(`([A-Za-z\\s&'.-]+Live[A-Za-z\\s&'.-]*)[,\\s]*${location.split(',')[0]}`, 'i')
              ];
              
              for (const venuePattern of venuePatterns) {
                const venueMatch = pageText.match(venuePattern);
                if (venueMatch) {
                  let venue = cleanVenueText(venueMatch[1].trim());
                  if (venue && venue.length > 3) {
                    // Add location if not already included
                    if (!venue.toLowerCase().includes(location.toLowerCase())) {
                      venue = `${venue}, ${location}`;
                    }
                    data.venue = venue;
                    this.log('✅ Extracted Ticketmaster venue from EDP+text:', data.venue);
                    return;
                  }
                }
              }
              
              // Fallback: Use location with "Event Venue" if specific venue not found
              data.venue = `Event Venue, ${location}`;
              this.log('✅ Using Ticketmaster location-based venue:', data.venue);
              return;
            }
          }
        } catch (error) {
          this.log('Failed to decode EDP parameter for venue:', error.message);
        }
      }
      
      // PRIORITY 2: Enhanced text search for venue names (based on console output)
      // From console we saw "Acrisure Arena" mentioned in the page text
      const ticketmasterVenuePatterns = [
        // Specific venues from console analysis
        /([A-Za-z\s&'.-]*Acrisure\s+Arena[A-Za-z\s&'.-]*)/i,
        // Generic venue patterns with enhanced filtering
        /([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\s&'.-]*),?\s*([A-Za-z\s,]+)/i,
        // Look for "at [venue]" patterns
        /\bat\s+([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Venue|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\s&'.-]*)/i,
        // Venue with location format
        /([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Venue|Amphitheater|Coliseum|Auditorium|Pavilion|Casino))[,\s]+([A-Za-z\s,]+)/i
      ];
      
      for (const pattern of ticketmasterVenuePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          let venue = match[1].trim();
          venue = cleanVenueText(venue);
          
          // Add location if available
          if (match[2] && !venue.toLowerCase().includes(match[2].toLowerCase())) {
            venue = `${venue}, ${match[2].trim()}`;
          }
          
          // Validate venue (not empty, not just "Ticketmaster", reasonable length)
          if (venue && venue.length > 3 && venue.length < 100 && 
              !venue.toLowerCase().match(/^(ticketmaster|checkout|credit|customer|protected|order|total|tickets?)$/)) {
            data.venue = venue;
            this.log('✅ Found enhanced Ticketmaster venue from pattern:', data.venue, 'using pattern:', pattern.source);
            return;
          }
        }
      }
      
      // PRIORITY 3: DOM element search for venue information
      const ticketmasterVenueSelectors = [
        '[data-testid*="venue"]',
        '[data-testid*="location"]', 
        '.venue-name, .venue-info',
        '.event-location, .location',
        'meta[property="event:location"]',
        // Look for elements containing "Arena" or other venue keywords
        ':contains("Arena"):not(:contains("Checkout")):not(:contains("Buy"))',
        ':contains("Stadium"):not(:contains("Checkout")):not(:contains("Buy"))'
      ];
      
      for (const selector of ticketmasterVenueSelectors) {
        try {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            let text;
            if (element.tagName === 'META') {
              text = element.content?.trim();
            } else {
              text = element.textContent?.trim();
            }
            
            if (text && text.length > 3) {
              const cleanedText = cleanVenueText(text);
              
              if (cleanedText && cleanedText.length > 3 && cleanedText.length < 100 &&
                  (cleanedText.includes('Arena') || cleanedText.includes('Stadium') || 
                   cleanedText.includes('Theater') || cleanedText.includes('Center') ||
                   cleanedText.includes('Hall') || cleanedText.includes('Live'))) {
                data.venue = cleanedText;
                this.log('✅ Extracted Ticketmaster venue from DOM:', data.venue);
                return;
              }
            }
          }
        } catch (error) {
          // Continue to next selector
        }
      }
      
      this.log('🔍 Ticketmaster enhanced venue extraction completed, no venue found');
    }

    // For Ticketmaster, try to extract venue from URL first
    if (window.location.hostname.includes('ticketmaster.com')) {
      const url = window.location.href;
      
      // Enhanced URL parsing for Ticketmaster checkout pages
      // Pattern: /the-commodores-the-spinners-rockford-illinois-06-20-2025/event/
      const locationMatch = url.match(/\/[^\/]+-([a-z-]+(?:-[a-z]+)*)-\d{2}-\d{2}-\d{4}/i);
      if (locationMatch) {
        let location = locationMatch[1];
        // Convert "rockford-illinois" to "Rockford, Illinois"
        location = location.replace(/-/g, ' ')
                          .replace(/\b\w/g, l => l.toUpperCase())
                          .replace(/\s+(Illinois|California|Texas|New York|Florida|Arizona|Nevada|Colorado|Michigan|Ohio|Pennsylvania|Georgia|North Carolina|Virginia|Washington|Oregon|Alabama|Tennessee|Louisiana|Kentucky|Indiana|Missouri|Wisconsin|Minnesota|Iowa|Kansas|Nebraska|Arkansas|Mississippi|Oklahoma|South Carolina|West Virginia|Maryland|Delaware|New Hampshire|Vermont|Maine|Connecticut|Rhode Island|Massachusetts|New Jersey|Hawaii|Alaska|Utah|Montana|Wyoming|North Dakota|South Dakota|Idaho)$/i, ', $1');
        
        // Look for venue keywords in page text near this location
        const venuePatterns = [
          new RegExp(`([A-Za-z\\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\\s&'.-]*)\\s*[,\\s]*${location.split(',')[0]}`, 'i'),
          new RegExp(`(Hard Rock[^,]*)[,\\s]*${location.split(',')[0]}`, 'i'),
          new RegExp(`([A-Za-z\\s&'.-]+Live[A-Za-z\\s&'.-]*)[,\\s]*${location.split(',')[0]}`, 'i')
        ];
        
        for (const pattern of venuePatterns) {
          const venueMatch = pageText.match(pattern);
          if (venueMatch) {
            let venue = venueMatch[1].trim();
            venue = cleanVenueText(venue);
            if (venue.length > 3 && venue.length < 80) {
              data.venue = `${venue}, ${location}`;
              this.log('Extracted venue from URL + text pattern:', data.venue);
              return;
            }
          }
        }
        
        // Fallback: use location with generic venue
        data.venue = location;
        this.log('Extracted location from URL:', data.venue);
      }
      
      // NEW: Try to extract from EDP parameter for more specific venue info
      const edpMatch = url.match(/edp=([^&]+)/);
      if (edpMatch) {
        try {
          const decodedEdp = decodeURIComponent(edpMatch[1]);
          this.log('Checking EDP for venue info:', decodedEdp);
          
          // Look for venue patterns in the EDP URL
          const venueInUrlMatch = decodedEdp.match(/\/venues\/[^\/]+\/([^\/]+)/);
          if (venueInUrlMatch) {
            let venue = venueInUrlMatch[1].replace(/-/g, ' ')
                                         .replace(/\b\w/g, l => l.toUpperCase());
            venue = cleanVenueText(venue);
            if (venue.length > 3) {
              data.venue = venue;
              this.log('Extracted venue from EDP URL:', data.venue);
              return;
            }
          }
        } catch (error) {
          this.log('Failed to decode EDP parameter:', error.message);
        }
      }
    }

    // Enhanced venue patterns with Ticketmaster-specific cleaning
    const venuePatterns = [
      // NEW: More specific venue patterns for Ticketmaster
      // Look for patterns like "Hard Rock Live Rockford, Rockford, IL"
      /([A-Za-z\s&'.-]*(?:Hard Rock|Madison Square|Staples|United Center|American Airlines|Wells Fargo|TD Garden|Barclays|Chase Center)[A-Za-z\s&'.-]*(?:,\s*[A-Za-z\s,]+)?)/i,
      // Look for "at [venue name]" patterns
      /\bat\s+([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Venue|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\s&'.-]*)/i,
      // Look for venue with location: "Hard Rock Live Rockford, Rockford, IL"
      /([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Venue|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\s&'.-]*,\s*[A-Za-z\s,]+)/i,
      // Look for standalone venue names
      /([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Venue|Amphitheater|Coliseum|Auditorium|Pavilion|Casino))/i,
      // Look for "venue:" or "location:" patterns
      /(?:venue|location)[:\s]+([A-Za-z\s&'.,\-]+)/i,
      // Look for Hard Rock specifically (common Ticketmaster venue)
      /(Hard Rock[^,.]*(?:[,\s]+[A-Za-z\s,]+)?)/i,
      // NEW: Look for patterns like "Event Location: Venue Name"
      /(?:Event\s+Location|Location)[:\s]+([A-Za-z\s&'.,\-]+)/i,
      // NEW: Look for patterns in checkout context
      /(?:Venue|At)[:\s]+([A-Za-z\s&'.,\-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Amphitheater|Coliseum|Auditorium|Pavilion|Casino)[A-Za-z\s&'.,\-]*)/i
    ];

    for (const pattern of venuePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        let venue = match[1].trim();
        venue = cleanVenueText(venue);
        
        // Validate venue (not empty, not just "Ticketmaster", reasonable length)
        if (venue && venue.length > 3 && venue.length < 100 && 
            !venue.toLowerCase().match(/^(ticketmaster|checkout|credit|customer|protected|order|total|tickets?)$/)) {
          data.venue = venue;
          this.log('Found venue from pattern:', data.venue, 'using pattern:', pattern.source);
          return; // Exit early on first good match
        }
      }
    }

    // NEW: Enhanced text search for venue near event title
    if (data.title && data.title !== 'Unknown Event') {
      // Look for venue mentioned near the event title in the page text
      const titleIndex = pageText.toLowerCase().indexOf(data.title.toLowerCase());
      if (titleIndex !== -1) {
        // Get text around the title (500 chars before and after)
        const contextText = pageText.substring(Math.max(0, titleIndex - 500), titleIndex + 500);
        
        // Try venue patterns in this focused context
        for (const pattern of venuePatterns) {
          const match = contextText.match(pattern);
          if (match) {
            let venue = match[1].trim();
            venue = cleanVenueText(venue);
            
            if (venue && venue.length > 3 && venue.length < 100 && 
                !venue.toLowerCase().match(/^(ticketmaster|checkout|credit|customer|protected)$/)) {
              data.venue = venue;
              this.log('Found venue near event title:', data.venue);
              return;
            }
          }
        }
      }
    }

    // If still no venue found and we're on Ticketmaster, try one more generic search
    if (!data.venue && window.location.hostname.includes('ticketmaster.com')) {
      // Look for any proper noun that might be a venue (capitalized words)
      const properNounPattern = /\b([A-Z][A-Za-z\s&'.-]{8,60}(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Live|Amphitheater|Coliseum|Auditorium|Pavilion|Casino))\b/g;
      const matches = pageText.match(properNounPattern);
      
      if (matches && matches.length > 0) {
        // Take the first reasonable match
        for (const match of matches) {
          let venue = cleanVenueText(match.trim());
          if (venue && venue.length > 8 && venue.length < 80 && 
              !venue.toLowerCase().includes('ticketmaster')) {
            data.venue = venue;
            this.log('Found venue from proper noun search:', data.venue);
            return;
          }
        }
      }
    }

    // Final fallback: Use platform name only if absolutely no venue found
    if (!data.venue && window.location.hostname.includes('ticketmaster.com')) {
      data.venue = 'Ticketmaster Event';
      this.log('Using fallback venue name:', data.venue);
    }
  }

  /**
   * Extract date from text patterns
   * @param {Object} data - Data object to enhance
   * @param {string} pageText - Full page text  
   */
  extractDate(data, pageText) {
    // Look for date patterns
    const datePatterns = [
      /(?:on\s+)?([A-Za-z]+\s+\d{1,2}(?:,\s*\d{4})?(?:\s+at\s+\d{1,2}:\d{2}(?:am|pm)?)?)/i,
      /(\d{1,2}\/\d{1,2}\/\d{4})/,
      /(\d{4}-\d{2}-\d{2})/
    ];

    for (const pattern of datePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.date = match[1].trim();
        this.log('Found date:', data.date);
        break;
      }
    }
  }

  /**
   * Aggressive price extraction as fallback when regular patterns fail
   * @param {Object} data - Data object to enhance
   * @param {string} pageText - Full page text
   */
  aggressivePriceExtraction(data, pageText) {
    this.log('Running aggressive price extraction fallback');

    // Look for any dollar amounts in the page - more permissive patterns
    const allPriceMatches = pageText.match(/\$\s*([\d,]+\.?\d*)/g);
    
    if (allPriceMatches && allPriceMatches.length > 0) {
      const prices = allPriceMatches
        .map(match => parseFloat(match.replace(/[$,]/g, '')))
        .filter(price => price > 0)
        .sort((a, b) => b - a); // Sort descending (highest first)

      this.log('Found all prices on page:', prices);

      // The highest price is likely the total
      if (!data.totalPrice && prices.length > 0) {
        // Look for a reasonable total price (usually > $20 for tickets)
        const reasonableTotal = prices.find(p => p > 20);
        if (reasonableTotal) {
          data.totalPrice = reasonableTotal;
          this.log('Aggressive: Set total price to highest reasonable amount:', data.totalPrice);
        }
      }

      // If we have total but no base, look for a price that's about 70-90% of total
      if (data.totalPrice && !data.basePrice && prices.length > 1) {
        const targetRange = [data.totalPrice * 0.7, data.totalPrice * 0.9];
        const baseCandidate = prices.find(p => p >= targetRange[0] && p <= targetRange[1]);
        
        if (baseCandidate && baseCandidate !== data.totalPrice) {
          data.basePrice = baseCandidate;
          this.log('Aggressive: Found base price candidate:', data.basePrice);
        }
      }
    }
  }
} 