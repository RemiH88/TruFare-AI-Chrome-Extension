/**
 * Authentication Routes
 *
 * Handles API endpoints related to user authentication (e.g., login, logout, signup).
 */
const express = require('express');
const router = express.Router();
const verifySupabaseAuth = require('../middleware/verifySupabaseAuth');
const { supabaseAdmin } = require('../config/supabase'); // Use admin client for server-side operations
const jwt = require('jsonwebtoken');
const { getSupabaseClientWithJWT } = require('../config/supabase');
const emailService = require('../services/emailService');

// POST /api/auth/session - Verify Supabase session and ensure user profile exists
// This endpoint expects ONLY Supabase JWTs, not Google access tokens
router.post('/session', process.env.NODE_ENV === 'development' ? (req, res, next) => {
  // Development bypass - create mock user
  req.user = { sub: 'dev-user-123', email: 'dev@test.com' };
  next();
} : verifySupabaseAuth, async (req, res) => {
  // verifySupabaseAuth middleware has already run and populated req.user if token is valid
  const supabaseUserId = req.user.sub; // Supabase User ID from JWT's sub claim
  const userEmail = req.user.email;

  if (!supabaseUserId) {
    return res.status(400).json({ message: 'User ID not found in token.' });
  }

  try {
    let profile;
    
    if (process.env.NODE_ENV === 'development' && supabaseUserId === 'dev-user-123') {
      // Development mode - skip database, return mock profile
      console.log('[AuthRoutes] Development mode: using mock profile');
      profile = {
        id: 'dev-user-123',
        full_name: 'Dev User',
        avatar_url: null,
        created_at: new Date().toISOString()
      };
    } else {
      // Production mode - use real database
      let { data: profileData, error: fetchError } = await supabaseAdmin
        .from('profiles') // Assuming your table is named 'profiles'
        .select('*')
        .eq('id', supabaseUserId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116: Row to be updated was not found (ok if we need to create)
        console.error('Error fetching profile:', fetchError);
        return res.status(500).json({ message: 'Error fetching user profile.', details: fetchError.message });
      }

      profile = profileData;

      if (!profile) {
        // Profile doesn't exist, create it
        // You might want to add more default fields here
        const { data: newProfile, error: insertError } = await supabaseAdmin
          .from('profiles')
          .insert({
            id: supabaseUserId, // Link to Supabase auth.users table
            // Add any other default fields you want for a new profile
            // e.g., full_name: req.user.user_metadata?.full_name || null,
          })
          .select()
          .single();

        if (insertError) {
          console.error('Error creating profile:', insertError);
          return res.status(500).json({ message: 'Error creating user profile.', details: insertError.message });
        }
        profile = newProfile;
        console.log('New profile created for user:', supabaseUserId);
      } else {
        console.log('Existing profile found for user:', supabaseUserId);
      }
    }

    // At this point, profile variable holds the user's profile from our table
    res.status(200).json({ 
      message: 'Session verified and profile ensured.', 
      user: {
        id: profile.id,
        email: userEmail, // Get email from JWT, not profile table
        // include other profile fields you want to return to the client
      }
    });

  } catch (error) {
    console.error('Error in /session endpoint:', error);
    res.status(500).json({ message: 'Internal server error processing session.', details: error.message });
  }
});

// POST /api/auth/chrome-extension - Handle Chrome Extension Google OAuth authentication
// This endpoint handles Google access tokens from Chrome extensions
router.post('/chrome-extension', async (req, res) => {
  const { access_token, user_info } = req.body;
  
  if (!access_token || !user_info) {
    return res.status(400).json({ message: 'Access token and user info are required.' });
  }

  try {
    console.log('[Chrome Extension Auth] Processing Google OAuth for user:', user_info.email);
    
    // Step 1: Verify the Google access token by calling Google's userinfo API
    const googleResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${access_token}`
      }
    });

    if (!googleResponse.ok) {
      console.error('[Chrome Extension Auth] Google token verification failed:', googleResponse.status);
      return res.status(401).json({ message: 'Invalid Google access token.' });
    }

    const googleUserInfo = await googleResponse.json();
    
    // Verify that the user_info matches what Google returns (security check)
    if (googleUserInfo.email !== user_info.email) {
      console.error('[Chrome Extension Auth] Email mismatch between provided user_info and Google response');
      return res.status(401).json({ message: 'User info verification failed.' });
    }

    console.log('[Chrome Extension Auth] Google token verified successfully');

    // Step 2: Create or get user in Supabase Auth
    const { data: usersList, error: getUserError } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000
    });
    
    if (getUserError) {
      console.error('[Chrome Extension Auth] Error listing users:', getUserError);
      return res.status(500).json({ message: 'Error checking user existence.', details: getUserError.message });
    }
    
    // Find user by email in the returned list
    const existingUser = usersList.users.find(user => user.email === user_info.email);
    let supabaseUser;
    
    if (existingUser) {
      // User exists
      supabaseUser = existingUser;
      console.log('[Chrome Extension Auth] Found existing user:', supabaseUser.id);
    } else {
      // Create new user
      const { data: newUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
        email: user_info.email,
        email_confirm: true,
        user_metadata: {
          name: user_info.name,
          picture: user_info.picture,
          provider: 'google',
          google_id: user_info.id
        }
      });
      
      if (createUserError) {
        console.error('[Chrome Extension Auth] Error creating user:', createUserError);
        return res.status(500).json({ message: 'Error creating user.', details: createUserError.message });
      }
      
      supabaseUser = newUser.user;
      console.log('[Chrome Extension Auth] Created new user:', supabaseUser.id);
      
      // 🎉 Send welcome email series for new users
      try {
        console.log('[Chrome Extension Auth] Sending welcome email series to new user:', user_info.email);
        const emailResult = await emailService.sendWelcomeSeriesEmail1(user_info.email, user_info.name || 'there');
        
        if (emailResult.success) {
          console.log('✅ Welcome email #1 sent successfully to:', user_info.email);
          
          // Schedule follow-up emails (Day 3 and Day 7) - placeholder for now
          await emailService.scheduleFollowUpEmails(supabaseUser.id, user_info.email, user_info.name || 'there');
          console.log('📅 Follow-up emails scheduled for new user');
        } else {
          console.error('❌ Failed to send welcome email:', emailResult.error);
          // Don't fail the authentication if email fails - just log it
        }
      } catch (emailError) {
        console.error('❌ Welcome email error (non-blocking):', emailError);
        // Email failure shouldn't block user registration
      }
    }

    // Step 3: Create/Update profile in our profiles table
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .upsert({
        id: supabaseUser.id,
        full_name: user_info.name,
        avatar_url: user_info.picture
      })
      .select()
      .single();

    if (profileError) {
      console.error('[Chrome Extension Auth] Error creating/updating profile:', profileError);
      // Don't fail the request if profile creation fails, just log it
    }

    // Step 4: Generate a custom Supabase JWT for the Chrome extension
    // This is the proper way to create a session token that works with your backend
    const jwtSecret = process.env.SUPABASE_JWT_SECRET;
    if (!jwtSecret) {
      console.error('[Chrome Extension Auth] SUPABASE_JWT_SECRET not configured');
      return res.status(500).json({ message: 'Server configuration error.' });
    }

    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + (24 * 60 * 60); // 24 hours

    const jwtPayload = {
      sub: supabaseUser.id,
      email: supabaseUser.email,
      aud: 'authenticated',
      role: 'authenticated',
      iat: now,
      exp: expiresAt,
      user_metadata: supabaseUser.user_metadata || {},
      app_metadata: supabaseUser.app_metadata || {}
    };

    const supabaseAccessToken = jwt.sign(jwtPayload, jwtSecret);

    console.log('[Chrome Extension Auth] Generated Supabase JWT for extension');

    // Return the session data with proper Supabase JWT
    res.status(200).json({
      message: 'Chrome extension authentication successful.',
      session: {
        access_token: supabaseAccessToken, // This is now a proper Supabase JWT
        refresh_token: null, // Chrome extensions handle refresh differently
        expires_in: 24 * 60 * 60, // 24 hours
        expires_at: expiresAt,
        token_type: 'bearer',
        user: {
          id: supabaseUser.id,
          email: supabaseUser.email,
          user_metadata: supabaseUser.user_metadata || {},
          app_metadata: supabaseUser.app_metadata || {}
        }
      },
      profile: profile
    });

  } catch (error) {
    console.error('[Chrome Extension Auth] Error in chrome-extension endpoint:', error);
    res.status(500).json({ message: 'Internal server error processing Chrome extension authentication.', details: error.message });
  }
});

// POST /api/auth/login - Placeholder for user login (Supabase handles this on client-side for OAuth)
// This route might be used for email/password login if you add it later.
router.post('/login', (req, res) => {
  console.log('POST /api/auth/login received with body:', req.body);
  // For Supabase OAuth, login is client-initiated. JWT is then sent to /api/auth/session.
  res.status(501).json({ message: 'Login via this route is not implemented for OAuth. Use client-side Supabase login and /api/auth/session.' });
});

// POST /api/auth/signup - Placeholder for user signup (Supabase handles this on client-side)
// This route might be used for email/password signup if you add it later.
router.post('/signup', (req, res) => {
  console.log('POST /api/auth/signup received with body:', req.body);
  res.status(501).json({ message: 'Signup via this route is not implemented for OAuth. Use client-side Supabase signup and /api/auth/session.' });
});

// POST /api/auth/logout - Client-side handles Supabase logout primarily
router.post('/logout', (req, res) => {
  console.log('POST /api/auth/logout received');
  // Client should call supabase.auth.signOut(). 
  // This backend endpoint could be used for any server-side session cleanup if necessary.
  res.status(200).json({ message: 'Logout acknowledged. Ensure client-side Supabase logout is performed.' });
});

// GET /api/auth/status - Placeholder for checking auth status
// Client can infer status from Supabase session or by calling /api/auth/session
router.get('/status', verifySupabaseAuth, (req, res) => {
  console.log('GET /api/auth/status received for user:', req.user.sub);
  // If verifySupabaseAuth passes, the user is authenticated with a valid Supabase JWT.
  res.status(200).json({ 
    success: true,
    message: 'User is authenticated.', 
    data: {
      isAuthenticated: true, 
      userId: req.user.sub, 
      email: req.user.email 
    },
    timestamp: new Date().toISOString()
  });
});

// Deprecated: Keep the old google-token endpoint for backward compatibility but mark it deprecated
router.post('/google-token', (req, res) => {
  console.log('[DEPRECATED] /google-token endpoint called. Use /chrome-extension instead.');
  res.status(410).json({ 
    message: 'This endpoint is deprecated. Please use /api/auth/chrome-extension instead.',
    deprecated: true
  });
});

// Test email endpoint (for testing SendGrid setup)
router.post('/test-email', async (req, res) => {
  try {
    const { email } = req.body;
    
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email address is required',
        timestamp: new Date().toISOString()
      });
    }

    console.log(`📧 Testing email to: ${email}`);
    const result = await emailService.sendTestEmail(email);
    
    if (result.success) {
      res.json({
        success: true,
        message: 'Test email sent successfully',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({
        success: false,
        message: 'Failed to send test email',
        error: result.error,
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    console.error('❌ Test email endpoint error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router; 