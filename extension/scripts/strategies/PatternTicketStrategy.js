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
    this.supportedPlatforms = ['SeatGeek', 'Ticketmaster', 'StubHub', 'VividSeats'];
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
      } else if (hostname.includes('vividseats.com')) {
        extractedData = this.extractVividSeatsPattern(url, urlParams);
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
             url.includes('/venue/') ||
             hostname.includes('checkout.ticketmaster.com'); // Checkout pages
    }

    // StubHub patterns
    if (hostname.includes('stubhub.com')) {
      return url.includes('/event/') || 
             url.includes('/performer/') || 
             url.includes('/venue/');
    }

    // Vivid Seats patterns
    if (hostname.includes('vividseats.com')) {
      return url.includes('/production/') || 
             url.includes('/checkout');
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

    // Enhanced validation: Check for essential fields, not just key count
    const hasEssentialData = data.eventTitle || data.eventId || data.totalPrice || data.basePrice;
    
    if (!hasEssentialData) {
      this.log('⚠️ SeatGeek: No essential data extracted, returning null');
      return null;
    }
    
    return data;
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

    // Handle checkout pages
    if (window.location.hostname.includes('checkout.ticketmaster.com')) {
      this.log('Processing Ticketmaster checkout page');
      
      // Extract event info from edp parameter (embedded event URL)
      const edpParam = urlParams.get('edp');
      if (edpParam) {
        const decodedEdp = decodeURIComponent(edpParam);
        this.log('Found edp parameter:', decodedEdp);
        
        // Extract event name from edp URL
        const eventNameMatch = decodedEdp.match(/\/([^\/]+)-tickets/);
        if (eventNameMatch) {
          data.eventTitle = this.urlDecodeAndFormat(eventNameMatch[1]);
        }
        
        // Extract event ID from edp URL
        const eventIdMatch = decodedEdp.match(/\/event\/([A-Z0-9]+)/);
        if (eventIdMatch) {
          data.eventId = eventIdMatch[1];
        }
      }
      
      // Extract pricing from visible page content
      this.extractCheckoutPricing(data);
      
      return data;
    }

    // Handle regular event pages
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

    // Enhanced validation: Check for essential fields, not just key count
    const hasEssentialData = data.eventTitle || data.eventId || data.totalPrice || data.basePrice;
    
    if (!hasEssentialData) {
      this.log('⚠️ Ticketmaster: No essential data extracted, returning null');
      return null;
    }
    
    return data;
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

    // Handle checkout pages specifically
    if (window.location.hostname.includes('checkout.stubhub.com')) {
      this.log('Processing StubHub checkout page');
      
      // Extract pricing from checkout page
      this.extractStubHubCheckoutPricing(data);
      
      // Extract event info from checkout page
      this.extractStubHubCheckoutEventInfo(data);
      
      return data;
    }

    // 🔧 ENHANCED: Handle StubHub event listing pages (current format)
    // URL: /benson-boone-san-diego-tickets-9-27-2025/event/158166767/?quantity=2&listingId=...
    if (window.location.hostname.includes('stubhub.com')) {
      this.log('Processing StubHub event listing page');
      
      // Extract pricing from listing page using enhanced patterns
      this.extractStubHubListingPricing(data, urlParams);
      
      // Extract event info from listing page
      this.extractStubHubListingEventInfo(data);
    }

    // Extract event ID from URL
    const eventIdMatch = url.match(/\/event\/(\d+)/);
    if (eventIdMatch) {
      data.eventId = eventIdMatch[1];
    }

    // 🔧 FIXED: Extract event name from URL path - handle titles BEFORE /event/
    // StubHub URL format: /benson-boone-san-diego-tickets-9-27-2025/event/158166767/
    const pathBeforeEvent = url.split('/event/')[0];
    if (pathBeforeEvent) {
      const pathSegments = pathBeforeEvent.split('/');
      const titleSegment = pathSegments[pathSegments.length - 1];
      
      if (titleSegment && titleSegment.length > 5) {
        // Extract artist/event name (first part before venue/date info)
        const titleParts = titleSegment.split('-');
        let eventTitle = '';
        
        // Look for common event title patterns
        for (let i = 0; i < titleParts.length; i++) {
          const part = titleParts[i];
          
          // Stop at common venue/location indicators
          if (part.match(/^(tickets|san|los|new|chicago|denver|phoenix|atlanta|dallas|houston|miami|seattle|boston|detroit|philadelphia|washington|baltimore|cleveland|pittsburgh|cincinnati|milwaukee|minneapolis|kansas|orlando|tampa|jacksonville|charlotte|nashville|memphis|louisville|richmond|norfolk|raleigh|greensboro|columbia|charleston|savannah|birmingham|mobile|montgomery|huntsville|tuscaloosa|auburn|florence|dothan|anniston|gadsden|decatur|opelika|troy|selma|andalusia|enterprise|ozark|eufaula|tuskegee|talladega|cullman|albertville|boaz|guntersville|arab|scottsboro|fort|muscle|rainbow|oneonta|jasper|hamilton|russellville|athens|madison|hartselle|moulton|red|hazel|phil|hanceville|good|sumiton|cordova|warrior|gardendale|trussville|pell|sylacauga|childersburg|coosa|rockford|equality|wetumpka|prattville|millbrook|pike|union|clayton|barbour|bullock|butler|chambers|cherokee|chilton|choctaw|clarke|clay|cleburne|coffee|colbert|conecuh|coosa|covington|crenshaw|cullman|dale|dallas|dekalb|elmore|escambia|etowah|fayette|franklin|geneva|greene|hale|henry|houston|jackson|jefferson|lamar|lauderdale|lawrence|lee|limestone|lowndes|macon|madison|marengo|marion|marshall|monroe|montgomery|morgan|perry|pickens|randolph|russell|shelby|st|sumter|talladega|tallapoosa|tuscaloosa|walker|washington|wilcox|winston)$/i)) {
            break;
          }
          
          // Stop at years (2024, 2025, etc.)
          if (part.match(/^(19|20)\d{2}$/)) {
            break;
          }
          
          if (eventTitle) {
            eventTitle += ' ';
          }
          eventTitle += part.charAt(0).toUpperCase() + part.slice(1);
        }
        
        if (eventTitle && eventTitle.length > 2) {
          data.eventTitle = eventTitle.trim();
          this.log('✅ Extracted title from URL path:', data.eventTitle);
        }
      }
    }

    // If no title from URL path, try alternative pattern after /event/
    if (!data.eventTitle) {
      const pathMatch = url.match(/\/event\/\d+\/([^\/\?]+)/);
      if (pathMatch) {
        data.eventTitle = this.urlDecodeAndFormat(pathMatch[1]);
        this.log('✅ Extracted title from post-event URL:', data.eventTitle);
      }
    }

    // Enhanced validation: Check for essential fields, not just key count
    const hasEssentialData = data.eventTitle || data.eventId || data.totalPrice || data.basePrice;
    
    if (!hasEssentialData) {
      this.log('⚠️ StubHub: No essential data extracted, returning null');
      return null;
    }
    
    return data;
  }

  /**
   * Extract data from Vivid Seats URL patterns
   * @param {string} url - Full URL
   * @param {URLSearchParams} urlParams - URL parameters
   * @returns {Object|null} Extracted data or null
   */
  extractVividSeatsPattern(url, urlParams) {
    this.log('Extracting Vivid Seats pattern');

    const data = {
      sourcePlatform: 'VividSeats',
      eventUrl: url,
      extractedAt: new Date().toISOString()
    };

    // Extract production ID from URL
    const productionIdMatch = url.match(/\/production\/(\d+)/);
    if (productionIdMatch) {
      data.eventId = productionIdMatch[1];
      this.log('Found Vivid Seats production ID:', data.eventId);
    }

    // Extract event title from URL path
    // Pattern: /kali-uchis-tickets-palm-desert-acrisure-arena-8-23-2025--concerts-pop/production/5753776
    const eventPathMatch = url.match(/\/([^\/]+)\/production\//);
    if (eventPathMatch) {
      const eventSlug = eventPathMatch[1];
      // Convert URL slug to readable title
      data.eventTitle = this.urlDecodeAndFormat(eventSlug)
        .replace(/-tickets-/gi, ' - ')
        .replace(/--\w+/gi, '') // Remove category suffixes like --concerts-pop
        .replace(/-/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase()); // Title case
      this.log('Extracted Vivid Seats event title:', data.eventTitle);
    }

    // Extract venue and location from event title
    if (data.eventTitle) {
      // Pattern: "Event Name - Location - Venue"
      const titleParts = data.eventTitle.split(' - ');
      if (titleParts.length >= 3) {
        data.eventTitle = titleParts[0].trim();
        data.venue = titleParts.slice(1).join(' - ').trim();
        this.log('Parsed Vivid Seats venue:', data.venue);
      }
    }

    // Extract URL parameters (if any pricing info is available)
    if (urlParams.has('ticketId')) {
      data.ticketId = urlParams.get('ticketId');
    }

    if (urlParams.has('quantity')) {
      data.ticketQuantity = parseInt(urlParams.get('quantity')) || 1;
    }

    // Handle checkout page specifics
    if (url.includes('/checkout')) {
      this.log('Processing Vivid Seats checkout page');
      this.extractVividSeatsCheckoutData(data, urlParams);
    }

    // Enhanced validation: Check for essential fields, not just key count
    const hasEssentialData = data.eventTitle || data.eventId || data.totalPrice || data.basePrice;
    
    if (!hasEssentialData) {
      this.log('⚠️ VividSeats: No essential data extracted, returning null');
      return null;
    }
    
    return data;
  }

  /**
   * Extract additional data from Vivid Seats checkout page
   * @param {Object} data - Data object to enhance
   * @param {URLSearchParams} urlParams - URL parameters
   */
  extractVividSeatsCheckoutData(data, urlParams) {
    try {
      // Extract from URL parameters
      if (urlParams.has('productionId')) {
        data.eventId = urlParams.get('productionId');
      }

      if (urlParams.has('ticketId')) {
        data.ticketId = urlParams.get('ticketId');
      }

      if (urlParams.has('quantity')) {
        data.ticketQuantity = parseInt(urlParams.get('quantity')) || 1;
      }

      // Extract pricing from checkout page DOM
      const pageText = document.body.innerText;
      
      // Look for total price patterns
      // Pattern: "$168.28 each (fees included)"
      const totalMatch = pageText.match(/\$(\d+(?:\.\d{2})?)\s+each\s*\(fees\s+included\)/i);
      if (totalMatch) {
        const totalPricePerTicket = parseFloat(totalMatch[1]);
        data.totalPrice = totalPricePerTicket * (data.ticketQuantity || 1);
        this.log('Found Vivid Seats total price:', data.totalPrice);
      }

      // Extract event info from checkout page
      const eventTitleElement = document.querySelector('h1, .event-title, [class*="event"]');
      if (eventTitleElement && !data.eventTitle) {
        data.eventTitle = eventTitleElement.textContent.trim();
        this.log('Found event title from checkout:', data.eventTitle);
      }

      const venueElement = document.querySelector('.venue, [class*="venue"]');
      if (venueElement && !data.venue) {
        data.venue = venueElement.textContent.trim();
        this.log('Found venue from checkout:', data.venue);
      }

      // Note: Base price will need to be calculated using the VividSeatsStrategy
      // since checkout page typically only shows total with fees included
      data.requiresBasePrice = true;

    } catch (error) {
      this.logError('Error extracting Vivid Seats checkout data', error);
    }
  }

  /**
   * Extract pricing from Ticketmaster checkout page
   * @param {Object} data - Data object to enhance with pricing
   */
  extractCheckoutPricing(data) {
    this.log('Extracting pricing from Ticketmaster checkout page');

    try {
      // Look for visible price text on checkout page
      const priceText = document.body.innerText;
      
      // Extract total (usually shown as "TOTAL $XX.XX")
      const totalMatch = priceText.match(/TOTAL[^$]*\$?([\d,]+\.?\d*)/i);
      if (totalMatch) {
        data.totalPrice = parseFloat(totalMatch[1].replace(/,/g, ''));
        this.log('Found total price from text:', data.totalPrice);
      }

      // Extract base ticket price (usually shown as "Standard Admission: $XX.XX")
      const ticketMatch = priceText.match(/(?:Standard Admission|Tickets?)[^$]*\$?([\d,]+\.?\d*)/i);
      if (ticketMatch) {
        data.basePrice = parseFloat(ticketMatch[1].replace(/,/g, ''));
        this.log('Found ticket price from text:', data.basePrice);
      }

      // Also try specific element selectors
      const totalElement = document.querySelector('.total, [class*="total"], [data-testid*="total"]');
      if (totalElement && !data.totalPrice) {
        const totalText = totalElement.textContent || totalElement.innerText;
        const priceMatch = totalText.match(/\$?([\d,]+\.?\d*)/);
        if (priceMatch) {
          data.totalPrice = parseFloat(priceMatch[1].replace(/,/g, ''));
          this.log('Found total from element:', data.totalPrice);
        }
      }

      // Look for ticket price elements
      const ticketElement = document.querySelector('.ticket-price, [class*="admission"], [data-testid*="ticket"]');
      if (ticketElement && !data.basePrice) {
        const priceText = ticketElement.textContent || ticketElement.innerText;
        const priceMatch = priceText.match(/\$?([\d,]+\.?\d*)/);
        if (priceMatch) {
          data.basePrice = parseFloat(priceMatch[1].replace(/,/g, ''));
          this.log('Found base price from element:', data.basePrice);
        }
      }

      // Extract event title from page if not found in URL
      if (!data.eventTitle) {
        const pageTitle = document.title;
        if (pageTitle && pageTitle.includes('Checkout')) {
          const titleParts = pageTitle.split('|')[0].split('-')[0].trim();
          if (titleParts) {
            data.eventTitle = titleParts;
            this.log('Extracted title from page title:', data.eventTitle);
          }
        }
      }

    } catch (error) {
      this.logError('Error extracting checkout pricing', error);
    }
  }

  /**
   * Extract pricing from StubHub checkout page
   * @param {Object} data - Data object to enhance with pricing
   */
  extractStubHubCheckoutPricing(data) {
    this.log('Extracting pricing from StubHub checkout page');

    try {
      const pageText = document.body.innerText;
      this.log('StubHub page text sample:', pageText.substring(0, 500));

      // 🔧 ENHANCED: Handle StubHub "each total" pricing format
      // Example: "$188 each total" means $188 per ticket INCLUDING fees
      const totalPricePatterns = [
        // Pattern: "$188 each total" or "$188 each" 
        /\$(\d+(?:\.\d{2})?)\s+each(?:\s+total)?/gi,
        // Pattern: "$188 incl. fees each"
        /\$(\d+(?:\.\d{2})?)\s+incl\.\s+fees\s+each/gi,
        // Pattern: "$188 total each" or variations
        /\$(\d+(?:\.\d{2})?)\s+(?:total\s+)?each/gi,
        // Fallback: any price with "each"
        /\$(\d+(?:\.\d{2})?)[^0-9]*each/gi
      ];

      let totalPricePerTicket = null;
      let ticketQuantity = 1;

      // Extract quantity from URL parameters first
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.has('quantity')) {
        ticketQuantity = parseInt(urlParams.get('quantity')) || 1;
        this.log('Found quantity from URL:', ticketQuantity);
      }

      // Extract quantity from page text if not in URL
      if (ticketQuantity === 1) {
        const quantityPatterns = [
          /(?:Quantity\s+)?(\d+)\s+tickets?/gi,
          /(\d+)\s+tickets?\s+together/gi,
          /(\d+)\s+tickets?\s+left/gi
        ];

        for (const pattern of quantityPatterns) {
          pattern.lastIndex = 0;
          const match = pattern.exec(pageText);
          if (match) {
            ticketQuantity = parseInt(match[1]);
            this.log('Found quantity from text:', ticketQuantity);
            break;
          }
        }
      }

      // Extract total price per ticket
      for (const pattern of totalPricePatterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(pageText);
        if (match) {
          totalPricePerTicket = parseFloat(match[1]);
          this.log('Found total price per ticket:', totalPricePerTicket, 'from pattern:', pattern.source);
          break;
        }
      }

      if (totalPricePerTicket && totalPricePerTicket > 0) {
        // StubHub shows total price per ticket including fees
        data.totalPrice = totalPricePerTicket * ticketQuantity;
        data.ticketQuantity = ticketQuantity;
        
        // 🔧 ESTIMATE base price vs fees (StubHub fees typically 10-20%)
        // Use 15% as average StubHub fee percentage
        const estimatedFeePercentage = 0.15;
        const estimatedBasePrice = totalPricePerTicket / (1 + estimatedFeePercentage);
        const estimatedFeePerTicket = totalPricePerTicket - estimatedBasePrice;
        
        data.basePrice = Math.round(estimatedBasePrice * ticketQuantity * 100) / 100;
        data.serviceFee = Math.round(estimatedFeePerTicket * ticketQuantity * 100) / 100;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        data.estimatedBreakdown = true; // Flag to indicate this is estimated
        
        this.log('✅ StubHub pricing extracted:', {
          totalPricePerTicket: totalPricePerTicket,
          quantity: ticketQuantity,
          totalPrice: data.totalPrice,
          estimatedBasePrice: data.basePrice,
          estimatedFees: data.serviceFee,
          feePercentage: data.feePercentage + '%'
        });
        
        return;
      }

      // 🔧 FALLBACK: Try original patterns for checkout pages
      const pricePatterns = [
        /(\d+)\s*[x×]\s*US\$\s*(\d+(?:\.\d{2})?)/gi,  // "1 x US$ 47"
        /(\d+)\s*[x×]\s*\$\s*(\d+(?:\.\d{2})?)/gi,    // "1 x $ 47" (fallback)
        /\$\s*(\d+(?:\.\d{2})?)\s*[x×]\s*(\d+)/gi     // "$ 47 x 1" (reverse)
      ];
      
      // Split page text into lines for better matching
      const lines = pageText.split('\n').map(line => line.trim()).filter(line => line.length > 0);
      this.log('StubHub checkout page lines (first 20):', lines.slice(0, 20));
      
      // Look for ticket pricing
      let ticketFound = false;
      for (const line of lines) {
        if (line.toLowerCase().includes('ticket') && !ticketFound) {
          this.log('Checking ticket line:', line);
          
          for (const pattern of pricePatterns) {
            pattern.lastIndex = 0;
            const match = pattern.exec(line);
            if (match) {
              const quantity = parseInt(match[1]);
              const pricePerTicket = parseFloat(match[2]);
              data.basePrice = quantity * pricePerTicket;
              data.ticketQuantity = quantity;
              ticketFound = true;
              this.log('Found StubHub ticket pricing:', { 
                quantity, 
                pricePerTicket, 
                totalBasePrice: data.basePrice,
                matchedLine: line,
                pattern: pattern.toString()
              });
              break;
            }
          }
          if (ticketFound) break;
        }
      }

      // Look for fee pricing  
      let feeFound = false;
      for (const line of lines) {
        if (line.toLowerCase().includes('fee') && !feeFound) {
          this.log('Checking fee line:', line);
          
          for (const pattern of pricePatterns) {
            pattern.lastIndex = 0;
            const match = pattern.exec(line);
            if (match) {
              const quantity = parseInt(match[1]);
              const feePerTicket = parseFloat(match[2]);
              data.serviceFee = quantity * feePerTicket;
              feeFound = true;
              this.log('Found StubHub fee pricing:', { 
                quantity, 
                feePerTicket, 
                totalFees: data.serviceFee,
                matchedLine: line,
                pattern: pattern.toString()
              });
              break;
            }
          }
          if (feeFound) break;
        }
      }

      // Calculate totals if we have base price and fees
      if (data.basePrice && data.serviceFee) {
        data.totalPrice = data.basePrice + data.serviceFee;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        this.log('✅ Calculated StubHub totals:', {
          basePrice: data.basePrice,
          serviceFee: data.serviceFee,
          totalPrice: data.totalPrice,
          feePercentage: data.feePercentage + '%'
        });
      }

    } catch (error) {
      this.logError('Error extracting StubHub pricing', error);
    }
  }

  /**
   * Extract event information from StubHub checkout page
   * @param {Object} data - Data object to enhance with event info
   */
  extractStubHubCheckoutEventInfo(data) {
    this.log('Extracting event info from StubHub checkout page');

    try {
      const pageText = document.body.innerText;
      
      // Try to extract event title from page content
      // Look for event name patterns (usually at the top of checkout pages)
      const eventTitlePatterns = [
        // Look for artist/event name before date patterns
        /^([A-Za-z\s&'.-]+?)(?:\s+Nov|\s+Dec|\s+Jan|\s+Feb|\s+Mar|\s+Apr|\s+May|\s+Jun|\s+Jul|\s+Aug|\s+Sep|\s+Oct|\s+\d{1,2}|\s+Sat|\s+Sun|\s+Mon|\s+Tue|\s+Wed|\s+Thu|\s+Fri)/m,
        // Look for text before venue/location patterns
        /^([A-Za-z\s&'.-]{3,50}?)(?:\s+at\s+|\s+\d{4}|\s+•)/m,
      ];

      // Also check document title
      const pageTitle = document.title;
      if (pageTitle && !pageTitle.toLowerCase().includes('stubhub')) {
        const titleParts = pageTitle.split('|')[0].split('-')[0].trim();
        if (titleParts && titleParts.length > 2) {
          data.eventTitle = titleParts;
          this.log('Extracted title from page title:', data.eventTitle);
        }
      }

      // Try text patterns if no title from page title
      if (!data.eventTitle) {
        for (const pattern of eventTitlePatterns) {
          const match = pageText.match(pattern);
          if (match) {
            let title = match[1].trim();
            if (title.length > 2 && title.length < 80 && 
                !title.toLowerCase().includes('checkout') &&
                !title.toLowerCase().includes('order') &&
                !title.toLowerCase().includes('summary')) {
              data.eventTitle = title;
              this.log('Extracted title from text pattern:', data.eventTitle);
              break;
            }
          }
        }
      }

      // Extract venue information
      const venuePatterns = [
        // Look for venue, city, state pattern
        /([A-Za-z\s&'.-]+(?:Casino|Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Complex|Amphitheater|Pavilion)[A-Za-z\s&'.-]*),?\s*([A-Za-z\s]+),?\s*([A-Z]{2})/i,
        // Look for venue name with location
        /([A-Za-z\s&'.-]{5,50}),\s*([A-Za-z\s]+),\s*([A-Z]{2})/i
      ];

      for (const pattern of venuePatterns) {
        const match = pageText.match(pattern);
        if (match) {
          if (match[1] && match[2] && match[3]) {
            data.venue = `${match[1].trim()}, ${match[2].trim()}, ${match[3]}`;
          } else {
            data.venue = match[1].trim();
          }
          this.log('Extracted venue:', data.venue);
          break;
        }
      }

      // Extract event title for StubHub checkout pages
      if (window.location.hostname.includes('checkout.stubhub.com')) {
        this.log('Extracting title from StubHub checkout page');
        
        // Try multiple methods for title extraction on StubHub checkout
        const titleSelectors = [
          'h1', 'h2', 'h3',                                    // Standard headings
          '[class*="event-title"]', '[class*="event-name"]',   // Event-specific classes
          '[class*="title"]', '[class*="name"]',               // Generic title classes
          '[data-testid*="event"]', '[data-testid*="title"]'   // Test ID patterns
        ];
        
        let bestTitle = '';
        let bestScore = 0;
        
        // Check each selector
        for (const selector of titleSelectors) {
          try {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
              const text = element.textContent?.trim();
              if (text && text.length > 3 && text.length < 100) {
                
                // Score the title based on quality indicators
                let score = 0;
                
                // Positive indicators
                if (text.match(/[A-Z][a-z]/)) score += 10;           // Proper capitalization
                if (text.includes(' ')) score += 5;                 // Multiple words
                if (text.match(/^[A-Za-z0-9\s\-&'\.]+$/)) score += 5; // Clean text
                if (text.length > 10 && text.length < 60) score += 5; // Good length
                
                // Negative indicators (subtract from score)
                if (text.includes('left to complete')) score -= 50;  // Timer text
                if (text.includes('Your order')) score -= 30;        // Order text
                if (text.includes('Checkout')) score -= 30;          // Checkout text
                if (text.includes('Please confirm')) score -= 30;    // Confirmation text
                if (text.includes('$') || text.includes('USD')) score -= 20; // Price text
                if (text.match(/^\d+$/)) score -= 20;                // Just numbers
                if (text.length < 5) score -= 10;                   // Too short
                if (text.length > 80) score -= 10;                  // Too long
                if (text.toLowerCase().includes('stubhub')) score -= 15; // Platform name
                
                this.log('StubHub title candidate:', { 
                  text, 
                  score, 
                  selector,
                  element: element.tagName + (element.className ? '.' + element.className : '')
                });
                
                if (score > bestScore) {
                  bestScore = score;
                  bestTitle = text;
                }
              }
            }
          } catch (error) {
            // Continue with other selectors
          }
        }
        
        // Also try to extract from page title if no good DOM title found
        if (bestScore < 10) {
          const pageTitle = document.title;
          if (pageTitle && !pageTitle.toLowerCase().includes('stubhub')) {
            // Clean up page title
            const cleanTitle = pageTitle
              .replace(/\s*[-|]\s*StubHub[^|]*$/i, '')  // Remove "- StubHub" suffix
              .replace(/StubHub\s*[-|]\s*/i, '')       // Remove "StubHub -" prefix
              .replace(/\s*[-|]\s*Tickets.*$/i, '')    // Remove "- Tickets..." suffix
              .trim();
            
            if (cleanTitle && cleanTitle.length > 3) {
              bestTitle = cleanTitle;
              bestScore = 15;
              this.log('Using cleaned page title for StubHub:', cleanTitle);
            }
          }
        }
        
        // Extract from URL path as final fallback
        if (bestScore < 5) {
          const pathParts = window.location.pathname.split('/');
          for (const part of pathParts) {
            if (part && part.length > 3 && !part.match(/^\d+$/) && 
                !part.includes('checkout') && !part.includes('secure')) {
              // Convert URL slug to readable title
              const urlTitle = part
                .replace(/-/g, ' ')
                .replace(/\b\w/g, l => l.toUpperCase());
              
              if (urlTitle.length > 3) {
                bestTitle = urlTitle;
                this.log('Using URL-derived title for StubHub:', urlTitle);
                break;
              }
            }
          }
        }
        
        if (bestTitle) {
          data.eventTitle = bestTitle;
          this.log('Final StubHub title selected:', bestTitle, 'with score:', bestScore);
        } else {
          this.log('Could not extract title from StubHub checkout page');
        }
      }

    } catch (error) {
      this.logError('Error extracting StubHub event info', error);
    }
  }

  /**
   * Extract pricing from StubHub event listing page (new method)
   * @param {Object} data - Data object to enhance with pricing
   * @param {URLSearchParams} urlParams - URL parameters
   */
  extractStubHubListingPricing(data, urlParams) {
    this.log('Extracting pricing from StubHub listing page');
    
    try {
      const pageText = document.body.innerText;
      
      // Extract quantity from URL parameters
      let ticketQuantity = 1;
      if (urlParams.has('quantity')) {
        ticketQuantity = parseInt(urlParams.get('quantity')) || 1;
        this.log('Found quantity from URL:', ticketQuantity);
      }
      
      // Extract price from "$188 each total" format
      const pricePatterns = [
        /\$(\d+(?:\.\d{2})?)\s+each(?:\s+total)?/gi,
        /\$(\d+(?:\.\d{2})?)\s+incl\.\s+fees\s+each/gi,
        /\$(\d+(?:\.\d{2})?)\s+(?:total\s+)?each/gi
      ];
      
      let totalPricePerTicket = null;
      for (const pattern of pricePatterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(pageText);
        if (match) {
          totalPricePerTicket = parseFloat(match[1]);
          this.log('Found StubHub listing price per ticket:', totalPricePerTicket);
          break;
        }
      }
      
      if (totalPricePerTicket && totalPricePerTicket > 0) {
        // Calculate totals
        data.totalPrice = totalPricePerTicket * ticketQuantity;
        data.ticketQuantity = ticketQuantity;
        
        // Estimate base price vs fees (StubHub fees typically 10-20%)
        const estimatedFeePercentage = 0.15;
        const estimatedBasePrice = totalPricePerTicket / (1 + estimatedFeePercentage);
        const estimatedFeePerTicket = totalPricePerTicket - estimatedBasePrice;
        
        data.basePrice = Math.round(estimatedBasePrice * ticketQuantity * 100) / 100;
        data.serviceFee = Math.round(estimatedFeePerTicket * ticketQuantity * 100) / 100;
        data.feeAmount = data.serviceFee;
        data.feePercentage = ((data.feeAmount / data.basePrice) * 100).toFixed(2);
        data.estimatedBreakdown = true;
        
        this.log('✅ StubHub listing pricing extracted:', {
          totalPricePerTicket: totalPricePerTicket,
          quantity: ticketQuantity,
          totalPrice: data.totalPrice,
          estimatedBasePrice: data.basePrice,
          estimatedFees: data.serviceFee,
          feePercentage: data.feePercentage + '%'
        });
      }
      
    } catch (error) {
      this.logError('Error extracting StubHub listing pricing', error);
    }
  }

  /**
   * Extract event info from StubHub listing page (new method)
   * @param {Object} data - Data object to enhance with event info
   */
  extractStubHubListingEventInfo(data) {
    this.log('Extracting event info from StubHub listing page');
    
    try {
      // 🔧 PRIORITY 1: DOM-based extraction (more reliable than text patterns)
      const titleSelectors = [
        // Specific StubHub selectors
        'h1[data-testid*="event"]',
        'h1[data-testid*="title"]', 
        '[data-testid="event-name"]',
        '[data-testid="event-title"]',
        // Generic heading selectors with content validation
        'h1:not(:contains("Buy")):not(:contains("StubHub")):not(:contains("Checkout"))',
        'h2:not(:contains("Buy")):not(:contains("StubHub")):not(:contains("Checkout"))',
        // Event-specific class selectors
        '.event-title:not(.generic)',
        '.event-name:not(.generic)',
        '[class*="event-title"]',
        '[class*="event-name"]',
        // Page title elements
        '.page-title:not(:contains("StubHub"))',
        '.main-title:not(:contains("StubHub"))',
        // Fallback heading selectors
        'h1', 'h2'
      ];
      
      let bestTitle = '';
      let bestScore = 0;
      
      for (const selector of titleSelectors) {
        try {
          const elements = document.querySelectorAll(selector);
          for (const element of elements) {
            const text = element.textContent?.trim();
            if (text && text.length > 3) {
              
              // 🎯 Enhanced validation to prevent generic content
              let score = 0;
              
              // Positive indicators
              if (text.match(/[A-Z][a-z]/)) score += 10;           // Proper capitalization
              if (text.includes(' ')) score += 5;                 // Multiple words
              if (text.match(/^[A-Za-z0-9\s\-&'\.\/]+$/)) score += 5; // Clean characters (allow / for Disney Descendants/Zombies)
              if (text.length > 10 && text.length < 80) score += 5; // Good length
              if (text.includes('/') || text.includes('&')) score += 5; // Event separators (Disney/Zombies)
              
              // BONUS for known event patterns
              if (text.includes('Disney')) score += 15;
              if (text.includes('Descendants')) score += 15;  
              if (text.includes('Zombies')) score += 15;
              if (text.match(/^[A-Z][a-z]+\s+[A-Z][a-z]+/)) score += 10; // "Title Case Events"
              
              // 🚫 CRITICAL: Reject generic StubHub content
              if (text.toLowerCase().includes('and theater tickets on')) score -= 100;
              if (text.toLowerCase().includes('concert and theater')) score -= 100;
              if (text.toLowerCase().includes('buy tickets')) score -= 50;
              if (text.toLowerCase().includes('stubhub')) score -= 30;
              if (text.toLowerCase().includes('checkout')) score -= 30;
              if (text.toLowerCase().includes('order summary')) score -= 30;
              if (text.toLowerCase().includes('billing')) score -= 30;
              if (text.toLowerCase().includes('payment')) score -= 30;
              if (text.toLowerCase().includes('left to complete')) score -= 50;
              if (text.toLowerCase().includes('resell your tickets')) score -= 50;
              if (text.toLowerCase().includes('user agreement')) score -= 50;
              if (text.toLowerCase().includes('privacy notice')) score -= 50;
              if (text.includes('$') || text.includes('USD')) score -= 20; // Price text
              if (text.match(/^\d+$/)) score -= 20;                // Just numbers
              if (text.length < 5) score -= 10;                   // Too short
              if (text.length > 100) score -= 10;                 // Too long
              
              this.log('StubHub title candidate:', { 
                text, 
                score, 
                selector,
                element: element.tagName + (element.className ? '.' + element.className : '')
              });
              
              if (score > bestScore && score > 0) {
                bestScore = score;
                bestTitle = text;
              }
            }
          }
        } catch (error) {
          // Continue with other selectors
        }
      }
      
      if (bestTitle && bestScore > 5) {
        data.eventTitle = bestTitle;
        this.log('✅ Extracted StubHub title from DOM:', bestTitle, 'Score:', bestScore);
        return;
      }
      
      // 🔧 PRIORITY 2: Page title extraction (fallback)
      const pageTitle = document.title;
      if (pageTitle && !pageTitle.toLowerCase().includes('stubhub')) {
        const titleParts = pageTitle.split('|')[0].split('-')[0].trim();
        if (titleParts && titleParts.length > 3 && 
            !titleParts.toLowerCase().includes('and theater tickets on') &&
            !titleParts.toLowerCase().includes('concert and theater')) {
          data.eventTitle = titleParts;
          this.log('✅ Extracted StubHub title from page title:', titleParts);
          return;
        }
      }
      
      // 🔧 PRIORITY 3: Enhanced text pattern matching (last resort)
      const pageText = document.body.innerText;
      
      // Filter out problematic sections first
      const cleanedPageText = pageText
        .replace(/(?:and theater tickets on.*?$)|(?:concert and theater.*?$)/gim, '') // Remove generic text
        .replace(/(?:Buy tickets.*?$)|(?:StubHub.*?$)/gim, '') // Remove StubHub marketing
        .replace(/(?:User Agreement.*?$)|(?:Privacy Notice.*?$)/gim, '') // Remove legal text
        .trim();
      
             // More specific patterns for actual event titles
       const titlePatterns = [
         // Look for "Event Name" followed by date/venue
         /^((?:Disney\s+)?[A-Z][a-zA-Z\/\s&'.-]{5,50}?)(?:\s+\d{1,2}\s+[A-Za-z]{3}|\s+at\s+)/m,
         // Look for event titles with slashes (Disney Descendants/Zombies)
         /^([A-Z][a-zA-Z\s]+\/[A-Za-z\s]+)(?:\s+\d{1,2}|\s+at\s+)/m,
         // Generic event pattern
         /^([A-Z][a-zA-Z\s&'.-]{5,50}?)(?:\s+\d{1,2}\s+[A-Za-z]{3})/m
       ];
      
      for (const pattern of titlePatterns) {
        const match = cleanedPageText.match(pattern);
        if (match && !data.eventTitle) {
          const title = match[1].trim();
          // Enhanced validation
          if (title.length > 5 && 
              !title.toLowerCase().includes('stubhub') &&
              !title.toLowerCase().includes('and theater tickets on') &&
              !title.toLowerCase().includes('concert and theater') &&
              !title.toLowerCase().includes('buy tickets')) {
            data.eventTitle = title;
            this.log('✅ Extracted StubHub title from enhanced pattern:', title);
            break;
          }
        }
      }
      
      // 🔧 Extract venue information (keep existing logic)
      if (!data.venue) {
        const venuePatterns = [
          /([A-Za-z\s&'.-]+(?:Arena|Stadium|Theater|Theatre|Centre|Center|Hall|Complex|Amphitheater|Pavilion)[A-Za-z\s&'.-]*),?\s*([A-Za-z\s]+),?\s*([A-Z]{2}|[A-Za-z\s]+)/i
        ];
        
        for (const pattern of venuePatterns) {
          const match = pageText.match(pattern);
          if (match) {
            if (match[1] && match[2] && match[3]) {
              data.venue = `${match[1].trim()}, ${match[2].trim()}, ${match[3]}`;
            } else {
              data.venue = match[1].trim();
            }
            this.log('Extracted venue from listing:', data.venue);
            break;
          }
        }
      }
      
      // Extract section information if available
      const sectionPattern = /Section\s+([A-Za-z0-9\s]+)(?:\s+Row\s+(\d+))?/i;
      const sectionMatch = pageText.match(sectionPattern);
      if (sectionMatch) {
        data.section = sectionMatch[1].trim();
        if (sectionMatch[2]) {
          data.row = sectionMatch[2];
        }
        this.log('Extracted section info:', { section: data.section, row: data.row });
      }
      
    } catch (error) {
      this.logError('Error extracting StubHub listing event info', error);
    }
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