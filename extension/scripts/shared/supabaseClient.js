import { createClient } from '@supabase/supabase-js';

// TODO: Replace with build-time environment variables in a later phase (Phase 10)
const SUPABASE_URL = 'https://kczcecrjptlghqnuzneh.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtjemNlY3JqcHRsZ2hxbnV6bmVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDc2MTUwNDMsImV4cCI6MjA2MzE5MTA0M30.8ARuW1uRMO4gQshF-2IIX64NVNeFnUuXVCNZm0POSzk';

if (SUPABASE_URL === 'YOUR_SUPABASE_URL' || SUPABASE_ANON_KEY === 'YOUR_SUPABASE_ANON_KEY') {
  console.warn(
    'Supabase URL or Anon Key is not configured. Please replace placeholders in extension/scripts/shared/supabaseClient.js. ' +
    'These will be replaced by build-time environment variables in Phase 10.'
  );
  // Potentially throw an error or disable features if not configured,
  // but for now, allow client creation with placeholders so UI can be developed.
}

// Create a custom storage adapter for chrome.storage.local
const chromeStorageAdapter = {
  getItem: (key) => {
    return new Promise((resolve) => {
      chrome.storage.local.get(key, (result) => {
        resolve(result[key] || null);
      });
    });
  },
  setItem: (key, value) => {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [key]: value }, () => {
        resolve(value);
      });
    });
  },
  removeItem: (key) => {
    return new Promise((resolve) => {
      chrome.storage.local.remove(key, () => {
        resolve();
      });
    });
  }
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    // Use our custom storage adapter instead of directly passing chrome.storage.local
    storage: chromeStorageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true // Important for OAuth redirects
  },
}); 