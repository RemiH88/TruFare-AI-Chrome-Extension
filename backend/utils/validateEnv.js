/**
 * Environment Variable Validation Utility
 * 
 * This script validates that critical environment variables are loaded correctly
 * before any service depends on them.
 */

/**
 * Validates required environment variables are present and non-empty
 * @param {string[]} requiredVars - Array of required environment variable names
 * @returns {boolean} - True if all required variables are present, otherwise throws an error
 */
function validateEnv(requiredVars = []) {
  const missing = [];
  
  // If no specific variables were provided, use a default set of critical variables
  const varsToCheck = requiredVars.length > 0 
    ? requiredVars 
    : [
        'SUPABASE_URL',
        'SUPABASE_ANON_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
        'JWT_SECRET',
        'ANTHROPIC_API_KEY'
      ];
  
  for (const varName of varsToCheck) {
    if (!process.env[varName] || process.env[varName].trim() === '') {
      missing.push(varName);
    }
  }
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  
  return true;
}

module.exports = validateEnv; 