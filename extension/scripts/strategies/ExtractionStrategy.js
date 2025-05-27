/**
 * ExtractionStrategy.js - Base interface for all ticket extraction strategies
 * 
 * This provides a consistent plugin system for different extraction methods:
 * - DOM-based extraction (existing BasicTicketStrategy)
 * - URL pattern-based extraction (PatternTicketStrategy)
 * - Official API-based extraction (SeatGeekApiStrategy, TicketmasterApiStrategy)
 * 
 * All strategies must implement the required methods to ensure compatibility
 * with the extraction engine and EventModel integration.
 */

export class ExtractionStrategy {
    constructor(name, priority = 50) {
        this.name = name;
        this.priority = priority; // Higher priority strategies are tried first
        this.supportedPlatforms = []; // Array of platform names this strategy supports
    }

    /**
     * Check if this strategy can handle the current page/context
     * @param {Object} context - Current page context (URL, DOM, etc.)
     * @returns {boolean} - True if strategy can handle this context
     */
    canHandle(context) {
        throw new Error('canHandle() must be implemented by extraction strategy');
    }

    /**
     * Extract ticket data from the current context
     * @param {Object} context - Current page context
     * @returns {Promise<Object|null>} - Extracted data or null if extraction failed
     */
    async extract(context) {
        throw new Error('extract() must be implemented by extraction strategy');
    }

    /**
     * Get strategy metadata for debugging and logging
     * @returns {Object} - Strategy information
     */
    getMetadata() {
        return {
            name: this.name,
            priority: this.priority,
            supportedPlatforms: this.supportedPlatforms,
            type: this.constructor.name
        };
    }

    /**
     * Validate extracted data meets minimum requirements
     * @param {Object} data - Extracted data
     * @returns {boolean} - True if data is valid
     */
    validateExtractedData(data) {
        if (!data || typeof data !== 'object') {
            return false;
        }

        // Minimum required fields for valid extraction
        const requiredFields = ['eventTitle', 'basePrice', 'totalPrice', 'sourcePlatform'];
        
        for (const field of requiredFields) {
            if (!data.hasOwnProperty(field) || data[field] === null || data[field] === undefined) {
                console.warn(`ExtractionStrategy: Missing required field '${field}' in extracted data`);
                return false;
            }
        }

        // Validate price fields are numbers and make sense
        if (typeof data.basePrice !== 'number' || typeof data.totalPrice !== 'number') {
            console.warn('ExtractionStrategy: Price fields must be numbers');
            return false;
        }

        if (data.basePrice < 0 || data.totalPrice < 0) {
            console.warn('ExtractionStrategy: Prices cannot be negative');
            return false;
        }

        if (data.totalPrice < data.basePrice) {
            console.warn('ExtractionStrategy: Total price cannot be less than base price');
            return false;
        }

        return true;
    }

    /**
     * Log extraction attempt for debugging
     * @param {string} action - Action being performed
     * @param {Object} details - Additional details to log
     */
    log(action, details = {}) {
        console.log(`[${this.name}] ${action}`, details);
    }

    /**
     * Log extraction error
     * @param {string} error - Error message
     * @param {Object} details - Additional error details
     */
    logError(error, details = {}) {
        console.error(`[${this.name}] ERROR: ${error}`, details);
    }
}

/**
 * ExtractionEngine - Manages multiple extraction strategies
 * Implements the strategy pattern with priority-based execution
 */
export class ExtractionEngine {
    constructor() {
        this.strategies = [];
        this.lastSuccessfulStrategy = null;
    }

    /**
     * Register a new extraction strategy
     * @param {ExtractionStrategy} strategy - Strategy to register
     */
    registerStrategy(strategy) {
        if (!(strategy instanceof ExtractionStrategy)) {
            throw new Error('Strategy must extend ExtractionStrategy');
        }

        this.strategies.push(strategy);
        // Sort by priority (highest first)
        this.strategies.sort((a, b) => b.priority - a.priority);
        
        console.log(`ExtractionEngine: Registered strategy '${strategy.name}' with priority ${strategy.priority}`);
    }

    /**
     * Get all registered strategies
     * @returns {Array<ExtractionStrategy>} - Array of registered strategies
     */
    getStrategies() {
        return [...this.strategies];
    }

    /**
     * Extract ticket data using the best available strategy
     * @param {Object} context - Current page context
     * @returns {Promise<Object|null>} - Extracted data or null if all strategies failed
     */
    async extract(context) {
        console.log('ExtractionEngine: Starting extraction with', this.strategies.length, 'strategies');

        // Try last successful strategy first if available
        if (this.lastSuccessfulStrategy && this.lastSuccessfulStrategy.canHandle(context)) {
            try {
                const result = await this.tryStrategy(this.lastSuccessfulStrategy, context);
                if (result) {
                    console.log('ExtractionEngine: Last successful strategy worked again');
                    return result;
                }
            } catch (error) {
                console.warn('ExtractionEngine: Last successful strategy failed, trying others');
            }
        }

        // Try all strategies in priority order
        for (const strategy of this.strategies) {
            if (strategy === this.lastSuccessfulStrategy) {
                continue; // Already tried above
            }

            if (!strategy.canHandle(context)) {
                strategy.log('Skipping - cannot handle current context');
                continue;
            }

            try {
                const result = await this.tryStrategy(strategy, context);
                if (result) {
                    this.lastSuccessfulStrategy = strategy;
                    console.log(`ExtractionEngine: Successfully extracted data using '${strategy.name}'`);
                    return result;
                }
            } catch (error) {
                strategy.logError('Extraction failed', { error: error.message });
            }
        }

        console.warn('ExtractionEngine: All strategies failed to extract data');
        return null;
    }

    /**
     * Try a specific strategy and validate results
     * @param {ExtractionStrategy} strategy - Strategy to try
     * @param {Object} context - Current page context
     * @returns {Promise<Object|null>} - Extracted data or null if failed
     */
    async tryStrategy(strategy, context) {
        strategy.log('Attempting extraction');
        
        const startTime = Date.now();
        const result = await strategy.extract(context);
        const duration = Date.now() - startTime;

        if (!result) {
            strategy.log('No data extracted');
            return null;
        }

        if (!strategy.validateExtractedData(result)) {
            strategy.logError('Extracted data failed validation');
            return null;
        }

        strategy.log('Extraction successful', { 
            duration: `${duration}ms`,
            eventTitle: result.eventTitle,
            basePrice: result.basePrice,
            totalPrice: result.totalPrice
        });

        return result;
    }

    /**
     * Get engine statistics for debugging
     * @returns {Object} - Engine statistics
     */
    getStats() {
        return {
            totalStrategies: this.strategies.length,
            strategies: this.strategies.map(s => s.getMetadata()),
            lastSuccessfulStrategy: this.lastSuccessfulStrategy?.name || null
        };
    }
} 