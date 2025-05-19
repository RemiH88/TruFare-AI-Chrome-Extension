/**
 * Supabase Client Configuration
 *
 * This file initializes and exports Supabase client instances.
 * It relies on environment variables for Supabase URL and keys.
 */

const { createClient } = require('@supabase/supabase-js');

// Ensure critical environment variables are loaded
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error('Missing SUPABASE_URL environment variable.');
}
if (!supabaseAnonKey) {
  throw new Error('Missing SUPABASE_ANON_KEY environment variable.');
}
if (!supabaseServiceRoleKey) {
  throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY environment variable.');
}

/**
 * Standard Supabase Client (User Context)
 *
 * Initialized with the public anon key. Respects RLS.
 * For operations requiring user-specific permissions, a new client instance
 * should be created with the user's JWT in the actual request handler or service.
 * Example: createClient(supabaseUrl, supabaseAnonKey, { global: { headers: { Authorization: `Bearer ${userJWT}` } } })
 */
const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Admin Supabase Client (Service Role Context)
 *
 * Initialized with the service_role key. Bypasses RLS.
 * Use with caution for administrative tasks only.
 */
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

module.exports = {
  supabase,
  supabaseAdmin,
  // Function to get a client instance with a user's JWT, useful for user-specific RLS
  getSupabaseClientWithJWT: (userJWT) => {
    if (!userJWT) {
      throw new Error('User JWT is required to create a user-specific Supabase client.');
    }
    return createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${userJWT}` } },
    });
  }
}; 