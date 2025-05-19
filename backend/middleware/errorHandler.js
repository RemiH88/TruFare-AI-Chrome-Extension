/**
 * Error Handling Middleware
 *
 * Catches errors passed via next(err) and formats a standard JSON response.
 */

/**
 * Standard API Response Formatter
 * @param {boolean} success - Indicates if the request was successful
 * @param {string} message - A human-readable message
 * @param {object|null} data - The payload data (if successful)
 * @param {object|null} error - Error details (if not successful)
 * @returns {object} - Standardized response object
 */
const formatResponse = (success, message, data = null, error = null) => {
  return {
    success,
    message,
    ...(data && { data }),
    ...(error && { error: { message: error.message, code: error.code, details: error.details } }),
    timestamp: new Date().toISOString(),
  };
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error("[ErrorHandler]:", err.stack || err);

  const statusCode = err.statusCode || 500;
  const message = err.message || "An unexpected error occurred.";

  // For production, you might want to hide stack traces or specific error details
  // const errorDetails = process.env.NODE_ENV === 'development' ? err.stack : {};

  res.status(statusCode).json(formatResponse(false, message, null, {
    message: err.message, 
    code: err.code || 'INTERNAL_SERVER_ERROR', 
    details: err.details 
    // stack: process.env.NODE_ENV === 'development' ? err.stack : undefined 
  }));
};

module.exports = {
  errorHandler,
  formatResponse,
}; 