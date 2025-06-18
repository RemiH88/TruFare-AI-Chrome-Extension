import { ExtractionStrategy } from './ExtractionStrategy.js';
import { EventModel } from '../models/EventModel.js';

/**
 * Ticketmaster Checkout Extraction Strategy
 * BREAKTHROUGH: Universal Application of VividSeats Strategy Framework
 * 
 * CORE PRINCIPLES (Applied from VividSeats):
 * 1. CHECKOUT-FOCUSED: Extract from checkout.ticketmaster.com where users click TruFare
 * 2. URL INTELLIGENCE: Use EDP parameter to get real event information
 * 3. QUANTITY DETECTION: Parse URL parameters for accurate fee calculation
 * 4. INTELLIGENT ESTIMATION: Smart fee calculation (Ticketmaster typically 20-35% fees)
 * 5. 100% ACCURACY: Every extraction must be precise for user trust
 */
class TicketmasterCheckoutStrategy extends ExtractionStrategy {
  constructor() {
    super('TicketmasterCheckout', 85); // Highest priority for checkout pages
  }

  /**
   * Check if this strategy can handle the current page/context
   * CRITICAL: Only handle checkout pages where users actually click TruFare
   */
  canHandle(context) {
    const url = context.url || window.location.href;
    console.log(`🎫 TicketmasterCheckoutStrategy: Checking URL: ${url}`);
    
    // MUST be Ticketmaster checkout domain
    if (!url.includes('checkout.ticketmaster.com')) {
      console.log(`🎫 TicketmasterCheckoutStrategy: Not checkout.ticketmaster.com domain`);
      return false;
    }
    
    // Additional validation: Must have checkout-specific patterns
    const checkoutIndicators = [
      'checkout',
      'ccp_src=', // Checkout URL parameter
      'edp=',     // Event details parameter
      'f_appview' // App view parameter
    ];
    
    const hasCheckoutIndicators = checkoutIndicators.some(indicator => url.includes(indicator));
    
    if (!hasCheckoutIndicators) {
      console.log(`🎫 TicketmasterCheckoutStrategy: Missing checkout indicators`);
      return false;
    }
    
    console.log(`🎫 TicketmasterCheckoutStrategy: ✅ Can handle checkout page`);
    return true;
  }

  /**
   * Legacy method for backwards compatibility
   */
  canExtract(url) {
    return this.canHandle({ url });
  }

  /**
   * Main extraction method - FOCUSED ON CHECKOUT PAGE ACCURACY
   * @param {Object} context - Current page context
   * @returns {Promise<Object|null>} - Extracted EventModel or null
   */
  async extract(context) {
    const url = context.url || window.location.href;
    console.log(`🎫 TicketmasterCheckoutStrategy: Starting checkout extraction from ${url}`);
    
    try {
      return await this.extractFromCheckout();
    } catch (error) {
      console.error('🎫 TicketmasterCheckoutStrategy: Extraction failed:', error);
      return null;
    }
  }

  async extractFromCheckout() {
    console.log('🛒 TicketmasterCheckoutStrategy: ====== STARTING CHECKOUT EXTRACTION ======');
    console.log(`🛒 URL: ${window.location.href}`);
    
    try {
      // STEP 1: Extract pricing from checkout page (VividSeats approach)
      console.log('🛒 STEP 1: Extracting pricing from page...');
      const pricingData = this.extractPricingFromPage();
      console.log('🛒 STEP 1 RESULT:', pricingData);
      
      if (!pricingData.totalPrice) {
        console.error('❌ TicketmasterCheckoutStrategy: No total price found - ABORTING');
        return null;
      }
      
      // STEP 2: Extract quantity from URL parameters (VividSeats approach)
      console.log('🛒 STEP 2: Extracting quantity...');
      const quantity = this.extractQuantityFromURL();
      console.log(`🛒 STEP 2 RESULT: quantity = ${quantity}`);
      
      // STEP 3: Intelligent base price estimation if not found (VividSeats approach)
      let basePrice = pricingData.basePrice;
      console.log('🛒 STEP 3: Determining base price...');
      console.log(`🛒 Base price from page extraction: ${basePrice}`);
      
      if (basePrice && quantity > 1) {
        // Check if extracted base price is per-ticket and needs to be multiplied
        const estimatedTotal = basePrice * quantity;
        const feeAmount = pricingData.totalPrice - estimatedTotal;
        const feePercentage = (feeAmount / estimatedTotal) * 100;
        
        console.log(`🛒 Checking if base price is per-ticket:`);
        console.log(`🛒   $${basePrice} × ${quantity} = $${estimatedTotal}`);
        console.log(`🛒   Fee would be: $${feeAmount / 100} (${feePercentage.toFixed(1)}%)`);
        
        // If fee percentage is reasonable (10-40%), this is likely per-ticket pricing
        if (feePercentage >= 10 && feePercentage <= 40) {
          basePrice = estimatedTotal;
          console.log(`🛒 ✅ Base price appears to be per-ticket, adjusted to total: $${basePrice}`);
        } else {
          console.log(`🛒 ❌ Base price appears to be total already (fee % ${feePercentage.toFixed(1)}% out of range)`);
        }
      }
      
      if (!basePrice && pricingData.totalPrice) {
        console.log('🛒 No base price found, estimating from total...');
        basePrice = this.estimateBasePriceFromTotal(pricingData.totalPrice, quantity);
        console.log(`🛒 Estimated base price: ${basePrice}`);
      }
      
      // STEP 4: Extract event details from checkout page (avoid insurance/delivery text)
      console.log('🛒 STEP 4: Extracting event details...');
      const checkoutEventData = this.extractCheckoutEventDetails();
      console.log('🛒 STEP 4 RESULT:', checkoutEventData);
      
      // STEP 5: Extract event information from URL EDP parameter
      console.log('🛒 STEP 5: Extracting EDP data...');
      const eventData = this.extractEventFromEDP();
      console.log('🛒 STEP 5 RESULT:', eventData);
      
      // Create EventModel with extracted data (URL title has priority)
      const extractedData = {
        eventTitle: eventData.title || checkoutEventData.title || 'Unknown Event', // ✅ URL title first
        venue: checkoutEventData.venue || eventData.venue || 'Unknown Venue', 
        eventDate: checkoutEventData.date || eventData.date,
        basePrice: basePrice,
        totalPrice: pricingData.totalPrice,
        taxAmount: pricingData.taxAmount || 0, // ✅ NEW: Include tax amount
        sourcePlatform: 'Ticketmaster',
        eventUrl: window.location.href,
        sectionName: checkoutEventData.section,
        quantity: quantity, // ✅ FIXED: Use 'quantity' not 'ticketQuantity'
        extractionMethod: 'checkout_vividseats_framework',
        extractionNotes: basePrice === this.estimateBasePriceFromTotal(pricingData.totalPrice, quantity) ? 
          'Base price estimated using VividSeats fee percentage logic' : 
          'Complete pricing extracted from checkout page'
      };
      
      console.log('🛒 ====== FINAL EXTRACTED DATA ======');
      console.log('🛒 extractedData:', extractedData);
      console.log('🛒 Expected fees: $' + ((extractedData.totalPrice - extractedData.basePrice) / 100).toFixed(2));
      console.log('🛒 Expected fee %: ' + (((extractedData.totalPrice - extractedData.basePrice) / extractedData.basePrice) * 100).toFixed(1) + '%');
      
      const eventModel = EventModel.fromExtractedData(extractedData);
      
      if (!eventModel || !eventModel.isValid()) {
        console.error('❌ TicketmasterCheckoutStrategy: EventModel creation failed');
        return null;
      }
      
      console.log('✅ TicketmasterCheckoutStrategy: EventModel created successfully');
      console.log('✅ EventModel data:', eventModel.toBackendFormat());
      return eventModel;
      
    } catch (error) {
      console.error('❌ TicketmasterCheckoutStrategy: Checkout extraction failed:', error);
      throw error;
    }
  }

  /**
   * Extract pricing from checkout page (adapted from VividSeats strategy)
   */
  extractPricingFromPage() {
    const pageText = document.body.innerText;
    console.log('📄 TicketmasterCheckoutStrategy: Page text sample (first 1000 chars):');
    console.log('=' * 50);
    console.log(pageText.substring(0, 1000));
    console.log('=' * 50);
    
    let basePrice = null;
    let totalPrice = null;
    
    // STEP 1: Extract TOTAL PRICE (with fees) - primary goal
          console.log('💸 TicketmasterCheckoutStrategy: Looking for total price...');
      
      // STEP 1.5: Extract TAX AMOUNT (Ticketmaster specific)
      console.log('💰 TicketmasterCheckoutStrategy: Looking for tax amount...');
      let taxAmount = null;
      const taxPatterns = [
        /tax[\s:]*\$(\d+(?:\.\d{2})?)/i,
        /\$(\d+(?:\.\d{2})?)\s*tax/i,
        /incl\.\s*\$(\d+(?:\.\d{2})?)\s*tax/i
      ];
      
      for (let i = 0; i < taxPatterns.length; i++) {
        const pattern = taxPatterns[i];
        const match = pageText.match(pattern);
        console.log(`💰 Tax Pattern ${i + 1}: ${pattern} → Match:`, match ? `$${match[1]}` : 'No match');
        
        if (match) {
          taxAmount = parseFloat(match[1]);
          console.log(`💰 ✅ FOUND tax amount: $${taxAmount} using pattern ${i + 1}`);
          break;
        }
      }
      
      const totalPricePatterns = [
      // PRIORITY 1: Look for checkout total specifically (not event page totals)
      /checkout\s*total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /payment\s*total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /amount\s*due[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /you\s*will\s*pay[\s:]*\$(\d+(?:\.\d{2})?)/i,
      
      // PRIORITY 2: Tax-inclusive patterns (common on Ticketmaster checkout)
      /total\s*\(incl\.\s*\$[\d.]+\s*tax\)[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /\$(\d+(?:\.\d{2})?)\s*\(incl\.\s*\$[\d.]+\s*tax\)/i,
      
      // PRIORITY 3: Final summary patterns
      /grand\s*total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /order\s*total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /final\s*total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      
      // PRIORITY 4: Generic total patterns (lower priority to avoid event page totals)
      /total[\s:]*\$(\d+(?:\.\d{2})?)/i,
      
      // PRIORITY 5: Last resort patterns
      /\$(\d+(?:\.\d{2})?)\s*(?:total|due)/i,
      // Pattern for standalone amounts (be more specific to avoid false matches)
      /(?:^|\n)\s*\$(\d{2,4}(?:\.\d{2})?)\s*(?:\n|$)/m
    ];
    
    for (let i = 0; i < totalPricePatterns.length; i++) {
      const pattern = totalPricePatterns[i];
      const match = pageText.match(pattern);
      console.log(`💸 Pattern ${i + 1}: ${pattern} → Match: ${match ? match[0] : 'No match'}`);
      
      if (match) {
        const candidatePrice = parseFloat(match[1]);
        console.log(`💸 Candidate total price: $${candidatePrice} from text: "${match[0]}"`);
        
        // Enhanced validation for total price
        if (candidatePrice >= 20 && candidatePrice <= 5000) { // Expanded reasonable range
          // Additional validation: if we already have a total price, prefer smaller amounts
          // (checkout totals are usually smaller than event page totals)
          if (!totalPrice || candidatePrice < totalPrice * 2) {
            totalPrice = candidatePrice;
            console.log(`💸 ✅ FOUND total price: $${totalPrice} using pattern: ${pattern}`);
            console.log(`💸 ✅ Matched text: "${match[0]}"`);
            break;
          } else {
            console.log(`💸 ⚠️ Skipping larger total price $${candidatePrice} (prefer smaller checkout total)`);
          }
        } else {
          console.log(`💸 ❌ Rejected total price $${candidatePrice} (out of range 20-5000)`);
        }
      }
    }
    
    // STEP 2: Extract BASE PRICE (without fees)
    console.log('💰 TicketmasterCheckoutStrategy: Looking for base price...');
    
    const basePricePatterns = [
      // PRIORITY 1: Ticket price with quantity (most reliable)
      /(?:standard\s+admission|general\s+admission|tickets?)[\s:]*\$(\d+(?:\.\d{2})?)\s*x\s*\d+/i,
      /\$(\d+(?:\.\d{2})?)\s*x\s*\d+/i,
      /\$(\d+(?:\.\d{2})?)\s*×\s*\d+/i,
      
      // PRIORITY 2: Explicit ticket pricing
      /(?:ticket\s+price|base\s+price|seat\s+price)[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /\$(\d+(?:\.\d{2})?)\s*(?:each|per\s+ticket)(?!\s*\(fees?\s+included\))/i,
      /\$(\d+(?:\.\d{2})?)\s*(?:\+\s*fees|\+\s*tax|before\s+fees)/i,
      
      // PRIORITY 3: Subtotal patterns (usually ticket price)
      /(?:subtotal|tickets?)[\s:]*\$(\d+(?:\.\d{2})?)/i,
      /(?:item\s+subtotal|ticket\s+subtotal)[\s:]*\$(\d+(?:\.\d{2})?)/i,
      
      // PRIORITY 4: Context-based patterns
      /tickets?\s*\$(\d+(?:\.\d{2})?)/i,
      /(?:^|\n)\s*\$(\d+(?:\.\d{2})?)\s*(?:\n|$)/m,
      
      // PRIORITY 5: Last resort - any reasonable price amount
      /\$(\d{2,3}(?:\.\d{2})?)/
    ];
    
    for (let i = 0; i < basePricePatterns.length; i++) {
      const pattern = basePricePatterns[i];
      const match = pageText.match(pattern);
      console.log(`💰 Pattern ${i + 1}: ${pattern} → Match: ${match ? match[0] : 'No match'}`);
      
      if (match) {
        const candidatePrice = parseFloat(match[1]);
        console.log(`💰 Candidate base price: $${candidatePrice} from text: "${match[0]}"`);
        
        // Enhanced validation: base price should be less than total price and reasonable
        if (candidatePrice >= 10 && candidatePrice <= 2000) {
          // If we have a total price, base should be less than total
          if (!totalPrice || candidatePrice <= totalPrice) {
            basePrice = candidatePrice;
            console.log(`💰 ✅ FOUND base price: $${basePrice} using pattern: ${pattern}`);
            console.log(`💰 ✅ Matched text: "${match[0]}"`);
            break;
          } else {
            console.log(`💰 ❌ Rejected base price $${candidatePrice} (greater than total $${totalPrice})`);
          }
        } else {
          console.log(`💰 ❌ Rejected base price $${candidatePrice} (out of range 10-2000)`);
        }
      }
    }
    
    console.log(`🎯 TicketmasterCheckoutStrategy: Final extracted prices - Base: $${basePrice}, Total: $${totalPrice}, Tax: $${taxAmount}`);
    
    return {
      basePrice: basePrice,
      totalPrice: totalPrice,
      taxAmount: taxAmount
    };
  }

  /**
   * Extract quantity from URL parameters (VividSeats approach)
   */
  extractQuantityFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    
    console.log('🔢 TicketmasterCheckoutStrategy: ====== QUANTITY DETECTION DEBUG ======');
    console.log(`🔢 Current URL: ${window.location.href}`);
    console.log(`🔢 URL Search params: ${window.location.search}`);
    
    // Try various quantity parameter names
    const quantityParams = ['quantity', 'qty', 'q', 'num', 'count'];
    
    console.log('🔢 Checking URL parameters for quantity...');
    for (const param of quantityParams) {
      const value = urlParams.get(param);
      console.log(`🔢 URL param '${param}': ${value}`);
      
      if (value) {
        const quantity = parseInt(value);
        if (quantity > 0 && quantity <= 10) { // Reasonable range
          console.log(`🔢 ✅ FOUND quantity from URL: ${quantity} (param: ${param})`);
          return quantity;
        } else {
          console.log(`🔢 ❌ Rejected URL quantity ${quantity} (out of range)`);
        }
      }
    }
    
    // Try to extract from page text patterns
    const pageText = document.body.innerText;
    console.log('🔢 No quantity in URL, searching page text...');
    console.log('🔢 Page text sample for quantity search:');
    console.log('🔢 ' + '='.repeat(80));
    console.log('🔢 ' + pageText.substring(0, 1500)); // Show more text for quantity search
    console.log('🔢 ' + '='.repeat(80));
    
    // Enhanced quantity patterns for Ticketmaster
    const quantityPatterns = [
      // Ticketmaster specific: "Resale Tickets: $62.00 x 2"
      /\$\d+(?:\.\d{2})?\s*x\s*(\d+)/i,
      // Alternative: "$62.00 × 2" with multiplication symbol
      /\$\d+(?:\.\d{2})?\s*×\s*(\d+)/i,
      // Generic: "2 x $62"
      /(\d+)\s*x\s*\$\d+/i,
      // Generic: "2 × $62"  
      /(\d+)\s*×\s*\$\d+/i,
      // Pattern: "Tickets: $62.00 each × 2"
      /\$\d+(?:\.\d{2})?\s*each\s*[×x]\s*(\d+)/i,
      // Pattern: "2 tickets"
      /(\d+)\s*ticket[s]?/i,
      // Pattern: "Quantity: 2"
      /quantity[\s:]*(\d+)/i,
      // Pattern: "Qty: 2"
      /qty[\s:]*(\d+)/i,
      // Pattern in summary: "Items (2)"
      /items?\s*\(\s*(\d+)\s*\)/i,
      // Pattern: "Total for 2 tickets"
      /total\s+for\s+(\d+)\s+tickets?/i
    ];
    
    console.log(`🔢 Testing ${quantityPatterns.length} quantity patterns...`);
    
    for (let i = 0; i < quantityPatterns.length; i++) {
      const pattern = quantityPatterns[i];
      const match = pageText.match(pattern);
      console.log(`🔢 Pattern ${i + 1}: ${pattern}`);
      console.log(`🔢   → Match: ${match ? match[0] : 'No match'}`);
      
      if (match) {
        const quantity = parseInt(match[1]);
        console.log(`🔢   → Extracted quantity: ${quantity}`);
        
        if (quantity > 0 && quantity <= 10) {
          console.log(`🔢 ✅ FOUND quantity from text: ${quantity} using pattern ${i + 1}: ${pattern}`);
          return quantity;
        } else {
          console.log(`🔢   ❌ Rejected quantity ${quantity} (out of range)`);
        }
      }
    }
    
    console.log('🔢 ❌ No quantity found in URL or page text, defaulting to 1');
    return 1;
  }

  /**
   * Intelligent base price estimation (adapted from VividSeats)
   */
  estimateBasePriceFromTotal(totalPrice, quantity = 1) {
    console.log('🧮 ===== BASE PRICE ESTIMATION DEBUG =====');
    console.log(`🧮 Input: totalPrice = $${totalPrice}, quantity = ${quantity}`);
    
    // Ticketmaster typically charges 20-35% in fees
    const typicalFeePercentages = [0.25, 0.20, 0.30, 0.18, 0.22, 0.35]; // 25%, 20%, 30%, 18%, 22%, 35%
    
    const totalPricePerTicket = totalPrice / quantity;
    console.log(`🧮 Total price per ticket: $${totalPricePerTicket} (total $${totalPrice} ÷ ${quantity})`);
    
    for (let i = 0; i < typicalFeePercentages.length; i++) {
      const feePercent = typicalFeePercentages[i];
      const estimatedBasePerTicket = Math.round(totalPricePerTicket / (1 + feePercent));
      const estimatedTotalBase = estimatedBasePerTicket * quantity;
      
      console.log(`🧮 Try ${i + 1}: ${(feePercent * 100).toFixed(0)}% fees`);
      console.log(`🧮   Per ticket: $${totalPricePerTicket} ÷ ${(1 + feePercent).toFixed(3)} = $${estimatedBasePerTicket}`);
      console.log(`🧮   Total base: $${estimatedBasePerTicket} × ${quantity} = $${estimatedTotalBase}`);
      
      // Check if this results in a reasonable price
      if (estimatedBasePerTicket > 10 && estimatedBasePerTicket < 800) {
        console.log(`🧮 ✅ SELECTED: Base price $${estimatedTotalBase} (${quantity} × $${estimatedBasePerTicket}, assuming ${(feePercent * 100).toFixed(0)}% fees)`);
        console.log(`🧮 Validation: $${estimatedTotalBase} → $${totalPrice} = $${(totalPrice - estimatedTotalBase) / 100} fees (${(((totalPrice - estimatedTotalBase) / estimatedTotalBase) * 100).toFixed(1)}%)`);
        return estimatedTotalBase;
      } else {
        console.log(`🧮 ❌ Rejected: $${estimatedBasePerTicket} per ticket (out of range 10-800)`);
      }
    }
    
    // Final fallback: assume 25% fees (Ticketmaster average)
    const fallbackBase = Math.round((totalPrice / quantity) / 1.25) * quantity;
    console.log(`🧮 ⚠️ FALLBACK: Using 25% fees → $${fallbackBase}`);
    console.log(`🧮 Fallback calculation: ($${totalPrice} ÷ ${quantity}) ÷ 1.25 × ${quantity} = $${fallbackBase}`);
    return fallbackBase;
  }

  /**
   * Extract event information from URL EDP parameter (Enhanced with URL Intelligence)
   */
  extractEventFromEDP() {
    const urlParams = new URLSearchParams(window.location.search);
    const edpParam = urlParams.get('edp');
    
    console.log('🔍 TicketmasterCheckoutStrategy: EDP parameter:', edpParam);
    
    if (edpParam) {
      try {
        // EDP parameter contains the original event URL - extract event info
        const eventIdMatch = edpParam.match(/\/event\/([A-Z0-9]+)/);
        let eventId = null;
        let title = null;
        
        if (eventIdMatch) {
          eventId = eventIdMatch[1];
          console.log('🆔 TicketmasterCheckoutStrategy: Found event ID:', eventId);
        }
        
        // ENHANCED: Extract event title from URL path (like VividSeats approach)
        // URL format: /artist-name-location-date/event/ID
        const urlPathMatch = edpParam.match(/ticketmaster\.com\/([^\/]+)\/event/);
        if (urlPathMatch) {
          const urlPath = urlPathMatch[1];
          console.log('🔍 TicketmasterCheckoutStrategy: URL path:', urlPath);
          
          // Convert URL path to readable title
          // "dwight-yoakam-palm-desert-california-07-12-2025" → "Dwight Yoakam"
          const pathParts = urlPath.split('-');
          
          // Find event name (UNIVERSAL logic for all event types)
          const locationWords = [
            // US Cities
            'palm', 'desert', 'california', 'los', 'angeles', 'new', 'york', 'chicago', 'boston', 'atlanta', 
            'dallas', 'houston', 'phoenix', 'denver', 'seattle', 'portland', 'miami', 'orlando', 'tampa', 
            'vegas', 'francisco', 'texas', 'nevada', 'florida', 'georgia', 'las', 'san', 'diego', 'jose',
            'antonio', 'charlotte', 'detroit', 'washington', 'nashville', 'baltimore', 'louisville', 'memphis',
            'oklahoma', 'city', 'milwaukee', 'albuquerque', 'tucson', 'fresno', 'sacramento', 'mesa', 'kansas',
            'colorado', 'springs', 'raleigh', 'omaha', 'virginia', 'beach', 'oakland', 'minneapolis', 'tulsa',
            'arlington', 'austin', 'columbus', 'indianapolis', 'philadelphia', 'phoenix'
          ];
          
          const eventTypeWords = [
            // Concert/Music
            'tour', 'concert', 'live', 'show', 'presents', 'featuring', 'world', 'experience', 'masa',
            // Sports
            'game', 'match', 'championship', 'playoffs', 'series', 'season', 'vs', 'versus',
            // Theater/Entertainment
            'musical', 'play', 'broadway', 'comedy', 'drama', 'performance',
            // Events
            'festival', 'conference', 'convention', 'expo', 'fair', 'gala', 'awards'
          ];
          
          const datePattern = /^\d{2}$/; // matches "07", "12", etc.
          const yearPattern = /^20\d{2}$/; // matches "2025", "2024", etc.
          
          let eventParts = [];
          for (let i = 0; i < pathParts.length; i++) {
            const part = pathParts[i].toLowerCase();
            
            // Stop if we hit a location word, event type word, date pattern, or year
            if (locationWords.includes(part) || 
                eventTypeWords.includes(part) || 
                datePattern.test(pathParts[i]) || 
                yearPattern.test(pathParts[i])) {
              console.log(`🎵 Stopping URL parsing at: "${pathParts[i]}" (${part})`);
              break;
            }
            
            // Special handling for various event types
            // Artists/Performers
            if (part === 'nba' || part === 'youngboy' || part === 'taylor' || part === 'swift' || 
                part === 'beyonce' || part === 'drake' || part === 'kanye' || part === 'west') {
              eventParts.push(this.capitalizeWords(pathParts[i]));
            }
            // Sports Teams
            else if (part === 'lakers' || part === 'dodgers' || part === 'warriors' || part === 'yankees' || 
                     part === 'cowboys' || part === 'patriots' || part === 'bulls' || part === 'heat' ||
                     part === 'knicks' || part === 'celtics' || part === 'rangers' || part === 'kings') {
              eventParts.push(this.capitalizeWords(pathParts[i]));
            }
            // General case
            else {
              eventParts.push(this.capitalizeWords(pathParts[i]));
            }
          }
          
          if (eventParts.length > 0) {
            title = eventParts.join(' ');
            console.log(`🎵 TicketmasterCheckoutStrategy: Extracted title from URL: "${title}"`);
          }
        }
        
        // ENHANCED: Try to extract venue from URL path as well
        let venue = null;
        if (urlPathMatch) {
          const urlPath = urlPathMatch[1];
          // Look for venue indicators in URL path after location
          // Example: "shakira-las-mujeres-ya-no-lloran-phoenix-arizona-06-22-2025"
          const pathParts = urlPath.split('-');
          
          // Find location parts (city, state) and try to construct venue
          const locationWords = ['phoenix', 'arizona', 'dallas', 'texas', 'los', 'angeles', 'california'];
          let locationIndex = -1;
          
          for (let i = 0; i < pathParts.length; i++) {
            if (locationWords.includes(pathParts[i].toLowerCase())) {
              locationIndex = i;
              break;
            }
          }
          
          if (locationIndex >= 0 && locationIndex < pathParts.length - 2) {
            // Try to build venue from location
            const city = this.capitalizeWords(pathParts[locationIndex]);
            const state = this.capitalizeWords(pathParts[locationIndex + 1]);
            
            // Common venue patterns for major cities
            const venueMap = {
              'Phoenix Arizona': 'Event Venue, Phoenix, Arizona', // Fallback
              'Dallas Texas': 'American Airlines Center, Dallas, TX',
              'Los Angeles California': 'Crypto.com Arena, Los Angeles, CA'
            };
            
            const locationKey = `${city} ${state}`;
            venue = venueMap[locationKey] || `${city}, ${state}`;
            console.log(`🏟️ TicketmasterCheckoutStrategy: Extracted venue from URL: "${venue}"`);
          }
        }

        return {
          eventId: eventId,
          title: title,
          venue: venue,
          date: null
        };
      } catch (error) {
        console.error('🔍 TicketmasterCheckoutStrategy: Error parsing EDP:', error);
      }
    }
    
    return {
      eventId: null,
      title: null,
      venue: null,
      date: null
    };
  }

  /**
   * Convert hyphenated words to proper case
   */
  capitalizeWords(str) {
    return str.split('-').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
  }

  /**
   * Extract event details from checkout page DOM (VividSeats approach)
   * CRITICAL: Avoid insurance and delivery popup text
   */
  extractCheckoutEventDetails() {
    const pageText = document.body.innerText;
    
    let title = null;
    let venue = null;
    let section = null;
    let date = null;
    
    // Extract title - CRITICAL: avoid insurance and delivery text
    console.log('📋 TicketmasterCheckoutStrategy: Extracting event title...');
    
    const titlePatterns = [
      // UNIVERSAL SPORTS PATTERNS (any team vs any team)
      /([A-Za-z\s]+(?:Lakers|Warriors|Dodgers|Yankees|Cowboys|Patriots|Bulls|Heat|Knicks|Celtics|Rangers|Kings|Giants|49ers|Rams|Clippers|Angels|Ducks|Galaxy|LAFC|FC|United|City|County|State|University|College)[A-Za-z\s]*)\s+(?:vs\.?\s+|at\s+|@\s+)([A-Za-z\s]+)/i,
      /([A-Za-z\s]+)\s+(?:vs\.?\s+|at\s+|@\s+)([A-Za-z\s]+(?:Lakers|Warriors|Dodgers|Yankees|Cowboys|Patriots|Bulls|Heat|Knicks|Celtics|Rangers|Kings|Giants|49ers|Rams|Clippers|Angels|Ducks|Galaxy|LAFC|FC|United|City|County|State|University|College)[A-Za-z\s]*)/i,
      // Generic sports pattern (any team vs any team)
      /([A-Za-z\s]{3,25})\s+(?:vs\.?\s+|at\s+|@\s+)([A-Za-z\s]{3,25})(?=\s|$)/i,
      
      // UNIVERSAL CONCERT/ARTIST PATTERNS
      // Artist names with common concert keywords
      /([A-Za-z0-9\s&'.-]{3,40})(?:\s+(?:Tour|Concert|Live|Show|World Tour|Experience|Presents|with|featuring))/i,
      // Artist names before venue indicators
      /([A-Za-z0-9\s&'.-]{3,40})(?=\s+(?:at|@)\s+[\w\s]+(?:Arena|Stadium|Theater|Theatre|Center|Park|Hall|Amphitheater|Pavilion))/i,
      
      // UNIVERSAL THEATER/BROADWAY PATTERNS
      /([A-Za-z\s&'.-]{3,40})(?:\s+(?:Musical|Play|Broadway|Show|Production|Comedy|Drama))/i,
      
      // UNIVERSAL EVENT PATTERNS (conferences, festivals, etc.)
      /([A-Za-z0-9\s&'.-]{3,40})(?:\s+(?:Festival|Conference|Convention|Expo|Fair|Gala|Awards|Championship))/i,
      
      // FALLBACK PATTERNS - extract from context
      // From page title or headers (HTML)
      /<title[^>]*>([^<]+?)(?:\s*\|\s*Ticketmaster|\s*-\s*Ticketmaster|$)/i,
      /(?:h1|h2|h3)[^>]*>([^<]+?)</i,
      
      // From event context keywords
      /(?:event|show|game|concert|performance)[\s\S]*?([A-Za-z0-9\s&'.-]{5,40})(?=\s*(?:at|@))/mi,
      
      // Last resort: any capitalized text not containing checkout terms
      /(?:^|\n)\s*([A-Z][A-Za-z0-9\s&'.-]{4,40})(?=\s*(?:\n|$|at\s|@\s))/m
    ];
    
    for (const pattern of titlePatterns) {
      const match = pageText.match(pattern);
      if (match && match[1]) {
        let candidateTitle = this.cleanText(match[1].trim());
        
        // STRICT VALIDATION: Reject insurance/delivery text
        const invalidTerms = [
          'ticket insurance', 'delivery', 'insurance for only', 'protect both',
          'ticketmaster customer', 'checkout', 'billing', 'mobile tickets',
          'electronic transfer', 'do not protect', 'another', 'minute ago',
          'protect my ticket', 'purchase a minute', 'both my tickets'
        ];
        
        const hasInvalidTerms = invalidTerms.some(term => 
          candidateTitle.toLowerCase().includes(term.toLowerCase())
        );
        
        if (!hasInvalidTerms && 
            candidateTitle.length >= 3 && 
            candidateTitle.length <= 50 &&
            !/^\d+$/.test(candidateTitle) &&
            !candidateTitle.toLowerCase().includes('by thu jun')) {
          
          title = candidateTitle;
          console.log(`📋 TicketmasterCheckoutStrategy: Extracted title: "${title}"`);
          break;
        } else {
          console.log(`❌ TicketmasterCheckoutStrategy: Rejected invalid title: "${candidateTitle}"`);
        }
      }
    }
    
    // Extract venue
    console.log('🏟️ TicketmasterCheckoutStrategy: Extracting venue...');
    
    const venuePatterns = [
      // PRIORITY 1: Specific venue extraction from URL or page
      // Extract from EDP URL parameter first (most reliable)
      /(?:at|@)\s*([A-Za-z\s]+(?:Arena|Stadium|Theater|Theatre|Center|Park|Hall|Amphitheater|Pavilion|Auditorium|Coliseum|Garden)(?:\s*,\s*[A-Za-z\s]+)?)/i,
      
      // PRIORITY 2: Common venue patterns with location
      /([A-Za-z\s]+(?:Arena|Stadium|Theater|Theatre|Center|Park|Hall|Amphitheater|Pavilion|Auditorium|Coliseum|Garden)(?:\s*,\s*[A-Za-z\s,]+)?)/i,
      
      // PRIORITY 3: Venue field extraction
      /venue[\s:]*([A-Za-z\s,.-]+?)(?:\n|$|,\s*\d)/i,
      /location[\s:]*([A-Za-z\s,.-]+?)(?:\n|$|,\s*\d)/i,
      
      // PRIORITY 4: Specific known venues
      /(American Airlines Center)/i,
      /(Dodger Stadium)/i,
      /(Madison Square Garden)/i,
      /(Staples Center)/i,
      /(Chase Center)/i,
      
      // PRIORITY 5: City, State patterns as fallback
      /([A-Za-z\s]+,\s*[A-Z]{2})/i,
      /(Los Angeles,?\s*CA)/i,
      /(New York,?\s*NY)/i,
      /(Chicago,?\s*IL)/i
    ];
    
    for (const pattern of venuePatterns) {
      const match = pageText.match(pattern);
      if (match && match[1]) {
        let candidateVenue = this.cleanText(match[1].trim());
        
        // Validate venue name
        const invalidVenueTerms = [
          'protect both my tickets', 'another ticketmaster', 'do not protect',
          'by thu jun', 'ticket purchase', 'minute ago'
        ];
        
        const hasInvalidVenueTerms = invalidVenueTerms.some(term => 
          candidateVenue.toLowerCase().includes(term.toLowerCase())
        );
        
        if (!hasInvalidVenueTerms && 
            candidateVenue.length >= 5 && 
            candidateVenue.length <= 100) {
          venue = candidateVenue;
          console.log(`🏟️ TicketmasterCheckoutStrategy: Extracted venue: "${venue}"`);
          break;
        }
      }
    }
    
    // Extract date
    const datePatterns = [
      /(?:Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{4}/i,
      /\d{1,2}\/\d{1,2}\/\d{4}/,
      /\d{4}-\d{2}-\d{2}/
    ];
    
    for (const pattern of datePatterns) {
      const match = pageText.match(pattern);
      if (match) {
        date = match[0];
        console.log(`📅 TicketmasterCheckoutStrategy: Extracted date: "${date}"`);
        break;
      }
    }
    
    return {
      title: title,
      venue: venue,
      section: section,
      date: date
    };
  }

  /**
   * Clean and validate extracted text (from VividSeats)
   */
  cleanText(text) {
    return text
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s&',-]/g, '')
      .trim();
  }

  /**
   * Strategy identification
   */
  getName() {
    return 'Ticketmaster Checkout Strategy (VividSeats Framework)';
  }

  getDescription() {
    return 'Extracts from Ticketmaster checkout pages using proven VividSeats framework patterns';
  }
}

export { TicketmasterCheckoutStrategy }; 