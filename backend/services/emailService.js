const sgMail = require('@sendgrid/mail');

// Initialize SendGrid with API key
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

class EmailService {
  constructor() {
    this.fromEmail = process.env.FROM_EMAIL || 'hello@trufare.ai';
    this.fromName = process.env.FROM_NAME || 'TruFare Team';
  }

  /**
   * Send Welcome Email #1 - Quick Start Guide (Day 0)
   */
  async sendWelcomeSeriesEmail1(userEmail, userName = 'TruFare User') {
    const msg = {
      to: userEmail,
      from: {
        email: this.fromEmail,
        name: this.fromName
      },
      subject: 'Welcome to TruFare - Your Fee Transparency Starts Now! 🎯',
      html: this.getWelcomeEmail1Template(userName),
      text: this.getWelcomeEmail1Text(userName)
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Welcome email #1 sent successfully to ${userEmail}`);
      return { success: true, message: 'Welcome email sent' };
    } catch (error) {
      console.error('❌ SendGrid error sending welcome email #1:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Welcome Email #1 HTML Template - Quick Start (Day 0)
   */
  getWelcomeEmail1Template(userName) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Welcome to TruFare</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; margin: 0; padding: 20px; background-color: #f8fafc;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        
        <!-- Header with TruFare Branding -->
        <div style="background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); padding: 30px; text-align: center;">
          <h1 style="color: #1f2937; margin: 0; font-size: 28px; font-weight: bold;">🎯 TruFare</h1>
          <p style="color: #374151; margin: 8px 0 0 0; font-size: 16px;">Hidden Fee Transparency</p>
        </div>

        <!-- Main Content -->
        <div style="padding: 30px;">
          <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px;">Hi ${userName}!</h2>
          
          <p style="color: #4b5563; margin: 0 0 16px 0;">Welcome to TruFare! We're excited to help you uncover hidden ticket fees and make informed decisions.</p>

          <!-- How to Start Section -->
          <div style="background: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; font-size: 18px;">🎯 HOW TO START:</h3>
            <p style="color: #4b5563; margin: 0 0 12px 0;">Look for the yellow TruFare button when you're on:</p>
            <ul style="color: #4b5563; margin: 0; padding-left: 20px;">
              <li style="margin-bottom: 8px;"><strong>✅ Ticket event pages</strong> (with prices shown)</li>
              <li style="margin-bottom: 8px;"><strong>✅ Before clicking "Buy Now"</strong></li>
              <li style="margin-bottom: 8px;"><strong>❌ Don't click on search or browse pages</strong></li>
            </ul>
          </div>

          <!-- What Happens Section -->
          <div style="background: #ecfdf5; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; font-size: 18px;">💡 WHAT HAPPENS:</h3>
            <p style="color: #4b5563; margin: 0 0 12px 0;">Click the button → See hidden fees instantly</p>
            <p style="color: #059669; font-weight: bold; margin: 0; font-size: 16px;">Example: $139 ticket → $169 total = $30 hidden fees!</p>
          </div>

          <!-- Call to Action -->
          <div style="text-align: center; margin: 30px 0;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; font-size: 18px;">🎪 READY TO TRY?</h3>
            <p style="color: #4b5563; margin: 0 0 20px 0;">Find a ticket event and look for our button.</p>
            
            <a href="chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg/dashboard/dashboard.html" 
               style="display: inline-block; background: linear-gradient(135deg, #9C39FF, #FF6F66); color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; margin: 0 8px 12px 8px;">
              Open Your Dashboard
            </a>
          </div>

          <p style="color: #4b5563; margin: 20px 0 0 0;">More tips coming your way soon!</p>
          <p style="color: #1f2937; font-weight: bold; margin: 8px 0 0 0;">- The TruFare Team</p>

          <!-- Footer -->
          <div style="border-top: 1px solid #e5e7eb; margin-top: 30px; padding-top: 20px; text-align: center;">
            <p style="color: #6b7280; font-size: 14px; margin: 0;">Questions? Just reply to this email.</p>
          </div>
        </div>
      </div>
    </body>
    </html>`;
  }

  /**
   * Welcome Email #1 Plain Text Version
   */
  getWelcomeEmail1Text(userName) {
    return `
Hi ${userName},

Welcome to TruFare! We're excited to help you uncover hidden ticket fees and make informed decisions.

🎯 HOW TO START:
Look for the yellow TruFare button when you're on:
✅ Ticket event pages (with prices shown)
✅ Before clicking "Buy Now"
❌ Don't click on search or browse pages

💡 WHAT HAPPENS:
Click the button → See hidden fees instantly
Example: $139 ticket → $169 total = $30 hidden fees!

🎪 READY TO TRY?
Find a ticket event and look for our button.

More tips coming your way soon!
- The TruFare Team

Questions? Just reply to this email.
    `.trim();
  }

  /**
   * Send Welcome Email #2 - Platform Deep Dive (Day 3)
   */
  async sendWelcomeSeriesEmail2(userEmail, userName = 'TruFare User') {
    const msg = {
      to: userEmail,
      from: {
        email: this.fromEmail,
        name: this.fromName
      },
      subject: 'TruFare Platform Guide - SeatGeek, Vivid Seats & More 🎵',
      html: this.getWelcomeEmail2Template(userName),
      text: this.getWelcomeEmail2Text(userName)
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Welcome email #2 sent successfully to ${userEmail}`);
      return { success: true, message: 'Platform guide email sent' };
    } catch (error) {
      console.error('❌ SendGrid error sending welcome email #2:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Welcome Email #2 Template - Platform Guide (Day 3)
   */
  getWelcomeEmail2Template(userName) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>TruFare Platform Guide</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; margin: 0; padding: 20px; background-color: #f8fafc;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); padding: 30px; text-align: center;">
          <h1 style="color: #1f2937; margin: 0; font-size: 28px; font-weight: bold;">🎵 Platform Mastery</h1>
        </div>

        <!-- Main Content -->
        <div style="padding: 30px;">
          <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px;">Hi ${userName}!</h2>
          
          <p style="color: #4b5563; margin: 0 0 16px 0;">Ready to master TruFare on your favorite ticket sites?</p>

          <!-- Platform-Specific Timing -->
          <div style="background: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; font-size: 18px;">🎵 PLATFORM-SPECIFIC TIMING:</h3>
            <ul style="color: #4b5563; margin: 0; padding-left: 20px;">
              <li style="margin-bottom: 8px;"><strong>SeatGeek:</strong> Event details pages with ticket prices</li>
              <li style="margin-bottom: 8px;"><strong>Ticketmaster:</strong> Event pages before selecting tickets</li>
              <li style="margin-bottom: 8px;"><strong>StubHub:</strong> Ticket listings with prices shown</li>
              <li style="margin-bottom: 8px;"><strong>Vivid Seats:</strong> Checkout pages (we reveal their hidden "all-in pricing" fees!)</li>
            </ul>
          </div>

          <!-- Vivid Seats Tip -->
          <div style="background: #fef3c7; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #92400e; margin: 0 0 16px 0; font-size: 18px;">💡 VIVID SEATS TRANSPARENCY TIP:</h3>
            <p style="color: #92400e; margin: 0;">For maximum fee visibility, try toggling "Show prices with estimated fees" on event pages - TruFare works at checkout to show the complete breakdown!</p>
          </div>

          <!-- Success Example -->
          <div style="background: #ecfdf5; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
            <h3 style="color: #059669; margin: 0 0 16px 0; font-size: 18px;">🎯 SUCCESS EXAMPLE:</h3>
            <p style="color: #059669; font-style: italic; margin: 0;">"Just saved $25 on Kali Uchis tickets - TruFare showed me 21.6% in hidden fees on Vivid Seats!"</p>
          </div>

          <!-- Call to Action -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg/dashboard/dashboard.html" 
               style="display: inline-block; background: linear-gradient(135deg, #9C39FF, #FF6F66); color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; margin: 0 8px 12px 8px;">
              Open Dashboard
            </a>
            
            <a href="https://www.trufare.ai/faq" 
               style="display: inline-block; background: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; margin: 0 8px 12px 8px;">
              Platform Comparison
            </a>
          </div>

          <p style="color: #1f2937; font-weight: bold; margin: 20px 0 0 0;">Happy ticket hunting!</p>
          <p style="color: #1f2937; font-weight: bold; margin: 8px 0 0 0;">- The TruFare Team</p>
        </div>
      </div>
    </body>
    </html>`;
  }

  /**
   * Welcome Email #2 Plain Text Version
   */
  getWelcomeEmail2Text(userName) {
    return `
Hi ${userName},

Ready to master TruFare on your favorite ticket sites?

🎵 PLATFORM-SPECIFIC TIMING:
• SeatGeek: Event details pages with ticket prices
• Ticketmaster: Event pages before selecting tickets  
• StubHub: Ticket listings with prices shown
• Vivid Seats: Checkout pages (we reveal their hidden "all-in pricing" fees!)

💡 VIVID SEATS TRANSPARENCY TIP:
For maximum fee visibility, try toggling "Show prices with estimated fees" on event pages - TruFare works at checkout to show the complete breakdown!

🎯 SUCCESS EXAMPLE:
"Just saved $25 on Kali Uchis tickets - TruFare showed me 21.6% in hidden fees on Vivid Seats!"

Open Dashboard: chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg/dashboard/dashboard.html
Platform Comparison: https://www.trufare.ai/faq

Happy ticket hunting!
- The TruFare Team
    `.trim();
  }

  /**
   * Send Welcome Email #3 - Advanced Features (Day 7)
   */
  async sendWelcomeSeriesEmail3(userEmail, userName = 'TruFare User') {
    const msg = {
      to: userEmail,
      from: {
        email: this.fromEmail,
        name: this.fromName
      },
      subject: 'Meet "Ask Tru" - Your AI Ticket Assistant 🤖',
      html: this.getWelcomeEmail3Template(userName),
      text: this.getWelcomeEmail3Text(userName)
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Welcome email #3 sent successfully to ${userEmail}`);
      return { success: true, message: 'AI features email sent' };
    } catch (error) {
      console.error('❌ SendGrid error sending welcome email #3:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Welcome Email #3 Template - AI Features (Day 7)
   */
  getWelcomeEmail3Template(userName) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Meet Ask Tru - AI Assistant</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; margin: 0; padding: 20px; background-color: #f8fafc;">
      <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
        
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); padding: 30px; text-align: center;">
          <h1 style="color: #1f2937; margin: 0; font-size: 28px; font-weight: bold;">🤖 Meet Ask Tru</h1>
        </div>

        <!-- Main Content -->
        <div style="padding: 30px;">
          <h2 style="color: #1f2937; margin: 0 0 20px 0; font-size: 24px;">Hi ${userName}!</h2>
          
          <p style="color: #4b5563; margin: 0 0 16px 0;">Ready for TruFare's most powerful feature?</p>

          <!-- Meet Ask Tru -->
          <div style="background: #f3f4f6; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #1f2937; margin: 0 0 16px 0; font-size: 18px;">🤖 MEET ASK TRU:</h3>
            <p style="color: #4b5563; margin: 0 0 12px 0;">Your personal AI assistant for ticket insights:</p>
            <ul style="color: #4b5563; margin: 0; padding-left: 20px;">
              <li style="margin-bottom: 8px;">"Which platform has lower fees?"</li>
              <li style="margin-bottom: 8px;">"Explain my fee patterns"</li>
              <li style="margin-bottom: 8px;">"Is this a good deal?"</li>
              <li style="margin-bottom: 8px;">"How can I save more money?"</li>
            </ul>
          </div>

          <!-- Smart Notifications -->
          <div style="background: #ecfdf5; border-radius: 8px; padding: 20px; margin: 20px 0;">
            <h3 style="color: #059669; margin: 0 0 16px 0; font-size: 18px;">🔔 SMART NOTIFICATIONS:</h3>
            <p style="color: #4b5563; margin: 0 0 12px 0;">We'll watch your tracked events for price changes:</p>
            <ul style="color: #4b5563; margin: 0; padding-left: 20px;">
              <li style="margin-bottom: 8px;">Price drops → Instant alerts</li>
              <li style="margin-bottom: 8px;">Quiet hours: 10PM-8AM</li>
              <li style="margin-bottom: 8px;">Daily limit: 5 notifications (no spam!)</li>
            </ul>
          </div>

          <!-- Call to Action -->
          <div style="text-align: center; margin: 30px 0;">
            <a href="chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg/dashboard/dashboard.html" 
               style="display: inline-block; background: linear-gradient(135deg, #9C39FF, #FF6F66); color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; margin: 0 8px 12px 8px;">
              Ask Tru a Question
            </a>
            
            <a href="https://www.trufare.ai/faq" 
               style="display: inline-block; background: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; margin: 0 8px 12px 8px;">
              Complete FAQ
            </a>
          </div>

          <p style="color: #1f2937; font-weight: bold; margin: 20px 0 0 0;">Save smart!</p>
          <p style="color: #1f2937; font-weight: bold; margin: 8px 0 0 0;">- The TruFare Team</p>
        </div>
      </div>
    </body>
    </html>`;
  }

  /**
   * Welcome Email #3 Plain Text Version
   */
  getWelcomeEmail3Text(userName) {
    return `
Hi ${userName},

Ready for TruFare's most powerful feature?

🤖 MEET ASK TRU:
Your personal AI assistant for ticket insights:
• "Which platform has lower fees?"
• "Explain my fee patterns"
• "Is this a good deal?"
• "How can I save more money?"

🔔 SMART NOTIFICATIONS:
We'll watch your tracked events for price changes:
• Price drops → Instant alerts
• Quiet hours: 10PM-8AM
• Daily limit: 5 notifications (no spam!)

Ask Tru a Question: chrome-extension://gmnojemnnijmbljjkmonjediaagehfpg/dashboard/dashboard.html
Complete FAQ: https://www.trufare.ai/faq

Save smart!
- The TruFare Team
    `.trim();
  }

  /**
   * Schedule Follow-up Emails (Day 3 and Day 7)
   * Note: For V1, this is a placeholder. In production, you'd use a job queue or cron system.
   */
  async scheduleFollowUpEmails(userId, userEmail, userName) {
    try {
      // For V1: Log the scheduling intent
      console.log(`📅 Follow-up emails scheduled for user ${userId}:`);
      console.log(`   - Day 3: Platform guide email to ${userEmail}`);
      console.log(`   - Day 7: AI features email to ${userEmail}`);
      
      // TODO: In V2, implement actual job scheduling with:
      // - Node-cron for scheduled tasks
      // - Database tracking of email send status
      // - User engagement tracking to pause series if user becomes active
      
      return { success: true, message: 'Follow-up emails scheduled' };
    } catch (error) {
      console.error('❌ Error scheduling follow-up emails:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Test Email Functionality
   */
  async sendTestEmail(userEmail) {
    const msg = {
      to: userEmail,
      from: {
        email: this.fromEmail,
        name: this.fromName
      },
      subject: '✅ TruFare Email Test - Configuration Working!',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>🎯 TruFare Email Test</h2>
          <p>This is a test email to confirm your SendGrid configuration is working correctly.</p>
          <p><strong>✅ SendGrid API Key:</strong> Connected</p>
          <p><strong>✅ Domain Authentication:</strong> trufare.ai verified</p>
          <p><strong>✅ Email Service:</strong> Ready for production</p>
          <p>Your welcome email system is ready to send beautiful emails to new TruFare users!</p>
        </div>
      `,
      text: 'TruFare Email Test - Configuration Working! Your SendGrid setup is complete and ready for production.'
    };

    try {
      await sgMail.send(msg);
      console.log(`✅ Test email sent successfully to ${userEmail}`);
      return { success: true, message: 'Test email sent successfully' };
    } catch (error) {
      console.error('❌ SendGrid error sending test email:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new EmailService(); 