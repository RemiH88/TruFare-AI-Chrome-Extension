/**
 * Anthropic Claude Client Configuration
 *
 * This file initializes and exports the Anthropic Claude client for AI data interpretation.
 */

const Anthropic = require('@anthropic-ai/sdk');

// Ensure Anthropic API key is loaded
const anthropicApiKey = process.env.ANTHROPIC_API_KEY;

if (!anthropicApiKey) {
  throw new Error('Missing ANTHROPIC_API_KEY environment variable.');
}

/**
 * Anthropic Claude Client
 * 
 * Configured for Claude Sonnet 3.5 for optimal balance of speed and intelligence
 */
const anthropic = new Anthropic({
  apiKey: anthropicApiKey,
});

/**
 * Default model configuration for TruFare AI analysis
 */
const DEFAULT_MODEL = 'claude-3-5-sonnet-20241022';
const DEFAULT_MAX_TOKENS = 1000;

module.exports = {
  anthropic,
  DEFAULT_MODEL,
  DEFAULT_MAX_TOKENS
}; 