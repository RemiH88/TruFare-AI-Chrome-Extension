# TruFare Welcome Email Implementation Guide

## 🎯 Overview
This document outlines how to implement welcome emails for new TruFare users when they sign up using Google OAuth.

## 📍 Where to Trigger Welcome Emails

### Option 1: Backend API Detection (Recommended)
**Location**: `backend/routes/authRoutes.js` - `/api/auth/chrome-extension` endpoint
**Trigger**: When a new user is created in Supabase

```javascript
// In /api/auth/chrome-extension endpoint, around line 130
if (!existingUser) {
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
  
  // 🎉 TRIGGER WELCOME EMAIL HERE
  await sendWelcomeEmail(user_info.email, user_info.name);
}
```

### Option 2: Supabase Database Triggers
**Location**: PostgreSQL trigger on `profiles` table
**Trigger**: When new profile row is inserted

```sql
-- Create a trigger function
CREATE OR REPLACE FUNCTION trigger_welcome_email()
RETURNS TRIGGER AS $$
BEGIN
  -- Call your welcome email service
  PERFORM pg_notify('welcome_email', json_build_object(
    'user_id', NEW.id,
    'email', NEW.email,
    'name', NEW.full_name
  )::text);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER welcome_email_trigger
  AFTER INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION trigger_welcome_email();
```

### Option 3: Supabase Edge Functions
**Location**: Supabase Edge Function triggered by database webhooks
**Trigger**: Database webhook on profile creation

## 📧 Email Service Implementation

### Step 1: Choose Email Provider
**Recommended Options:**
- **SendGrid** (reliable, good API)
- **Resend** (modern, developer-friendly)
- **Mailgun** (powerful, good for transactional emails)
- **Nodemailer** + SMTP (budget option)

### Step 2: Create Email Service Module

```javascript
// backend/services/emailService.js
const sgMail = require('@sendgrid/mail'); // Using SendGrid as example

class EmailService {
  constructor() {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
  }

  async sendWelcomeEmail(userEmail, userName) {
    try {
      console.log(`📧 Sending welcome email to ${userEmail}`);
      
      const msg = {
        to: userEmail,
        from: {
          email: 'hello@trufare.ai', // Your verified sender
          name: 'TruFare Team'
        },
        subject: '🎉 Welcome to TruFare - Start Saving on Ticket Fees!',
        templateId: 'd-1234567890abcdef', // SendGrid template ID
        dynamicTemplateData: {
          user_name: userName || 'there',
          app_name: 'TruFare',
          dashboard_url: 'https://dashboard.trufare.ai', // When you have one
          features: [
            'Track ticket fees across platforms',
            'Get AI-powered savings insights',
            'Ask Tru questions about your spending',
            'Receive price drop notifications'
          ]
        }
      };

      await sgMail.send(msg);
      console.log(`✅ Welcome email sent successfully to ${userEmail}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to send welcome email to ${userEmail}:`, error);
      return false;
    }
  }

  async sendFeatureTipsEmail(userEmail, userName, userStats) {
    // Follow-up email after user has tracked some events
    // "Here's how you're saving money with TruFare!"
  }
}

module.exports = new EmailService();
```

### Step 3: Email Template Content

**Welcome Email Template Ideas:**
```html
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    
    <!-- Header -->
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #FAE355;">🎉 Welcome to TruFare!</h1>
      <p style="color: #666; font-size: 16px;">Your AI-powered ticket fee tracker</p>
    </div>

    <!-- Personal Greeting -->
    <div style="margin-bottom: 30px;">
      <h2>Hi {{user_name}}! 👋</h2>
      <p>Thanks for installing the TruFare Chrome extension! You're now equipped with the smartest way to track and save money on ticket fees.</p>
    </div>

    <!-- Key Features -->
    <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 30px;">
      <h3>🚀 What you can do with TruFare:</h3>
      <ul style="line-height: 1.6;">
        <li><strong>Track Fees:</strong> Automatically extract and analyze ticket fees from SeatGeek, Ticketmaster & more</li>
        <li><strong>AI Insights:</strong> Get color-coded badges showing if you're getting a good deal</li>
        <li><strong>Ask Tru:</strong> Chat with our AI to understand your spending patterns</li>
        <li><strong>Price Alerts:</strong> Get notified when prices drop on events you're tracking</li>
      </ul>
    </div>

    <!-- Quick Start -->
    <div style="margin-bottom: 30px;">
      <h3>🎯 Quick Start:</h3>
      <ol style="line-height: 1.6;">
        <li>Visit any ticket page (SeatGeek, Ticketmaster, etc.)</li>
        <li>Click the yellow TruFare button to track fees</li>
        <li>Open the dashboard to see your savings</li>
        <li>Ask Tru questions about your fee patterns</li>
      </ol>
    </div>

    <!-- CTA Button -->
    <div style="text-align: center; margin-bottom: 30px;">
      <a href="{{dashboard_url}}" style="
        background: linear-gradient(135deg, #FAE355 0%, #F5D93A 100%);
        color: #1a1a1a;
        padding: 14px 28px;
        text-decoration: none;
        border-radius: 8px;
        font-weight: 600;
        display: inline-block;
      ">Open TruFare Dashboard</a>
    </div>

    <!-- Footer -->
    <div style="text-align: center; color: #666; font-size: 14px;">
      <p>Happy saving! 💰<br>The TruFare Team</p>
      <p><a href="#" style="color: #9C39FF;">Unsubscribe</a> | <a href="#" style="color: #9C39FF;">Support</a></p>
    </div>

  </div>
</body>
</html>
```

## 🔧 Implementation Steps

### Step 1: Set Up Email Service
```bash
# Install email provider SDK
npm install @sendgrid/mail
# OR
npm install resend
# OR 
npm install nodemailer
```

### Step 2: Add Environment Variables
```bash
# backend/.env
SENDGRID_API_KEY=your_sendgrid_api_key
WELCOME_EMAIL_TEMPLATE_ID=d-1234567890abcdef
FROM_EMAIL=hello@trufare.ai
```

### Step 3: Modify Auth Route
```javascript
// In backend/routes/authRoutes.js
const emailService = require('../services/emailService');

// In the chrome-extension endpoint after creating new user:
if (!existingUser) {
  // ... user creation code ...
  
  // Send welcome email (non-blocking)
  emailService.sendWelcomeEmail(user_info.email, user_info.name)
    .catch(error => console.error('Welcome email failed:', error));
}
```

### Step 4: Add Email Templates to Email Provider
1. Create account with SendGrid/Resend/etc.
2. Design welcome email template
3. Get template ID
4. Configure sender authentication

## 🎯 Advanced Features

### Follow-up Email Sequence
```javascript
// After user tracks first event (in /api/events endpoint)
if (userEventCount === 1) {
  await emailService.sendFirstEventCelebration(userEmail, userName);
}

// After user saves significant amount
if (totalSavings > 50) {
  await emailService.sendSavingsMilestone(userEmail, userName, totalSavings);
}
```

### Personalized Insights Email
```javascript
// Weekly email with user's fee patterns
await emailService.sendWeeklyInsights(userEmail, {
  eventsTracked: 5,
  totalSaved: 67.50,
  avgFeePercentage: 18.3,
  bestPlatform: 'SeatGeek',
  tip: 'You could save 12% more by avoiding peak booking times'
});
```

## 📊 Email Analytics
Track email performance:
- Open rates
- Click-through rates  
- User engagement after emails
- Conversion to active usage

## 🔒 Compliance Considerations
- Include unsubscribe link
- Honor opt-out requests
- Follow CAN-SPAM Act guidelines
- GDPR compliance for EU users
- Store email preferences in database

## 💡 Cost Considerations
**SendGrid Pricing:**
- Free: 100 emails/day
- Essentials: $19.95/month for 50K emails
- Pro: $89.95/month for 100K emails

**When to Send:**
- Welcome email: Immediately on signup
- Feature tips: 24 hours after signup  
- Weekly insights: If user has >3 tracked events
- Savings milestones: When user hits $25, $50, $100+ saved 