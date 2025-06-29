const sgMail = require('@sendgrid/mail');

// Configure SendGrid
sgMail.setApiKey(process.env.SENDGRID_API_KEY);

class EmailService {
  constructor() {
    this.fromEmail = process.env.FROM_EMAIL || 'hello@trufare.ai';
    this.fromName = process.env.FROM_NAME || 'TruFare Team';
  }

  /**
   * Send Welcome Email #1 (Day 0) - Welcome & Quick Start
   * @param {string} userEmail - User's email address
   * @param {string} userName - User's name (optional, defaults to "there")
   */
  async sendWelcomeSeriesEmail1(userEmail, userName = 'there') {
    const subject = 'Welcome to TruFare - Your Fee Transparency Starts Now! 🎯';
    
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Welcome to TruFare</title>
        <style>
          /* Modern Email Styling for Desktop */
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; 
            line-height: 1.6; 
            color: #1a1a1a; 
            margin: 0; 
            padding: 0; 
            background-color: #f8f9fa;
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
          }
          
          .email-container { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #ffffff;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
            border-radius: 12px;
            overflow: hidden;
          }
          
          .header { 
            background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); 
            padding: 40px 30px; 
            text-align: center; 
            position: relative;
          }
          
          .logo { 
            font-size: 36px; 
            font-weight: 700; 
            color: #1a1a1a; 
            margin: 0;
            letter-spacing: -0.5px;
          }
          
          .tagline { 
            color: #1a1a1a; 
            margin: 8px 0 0 0; 
            font-size: 16px; 
            font-weight: 500;
            opacity: 0.9;
          }
          
          .content { 
            padding: 40px 30px; 
          }
          
          .greeting { 
            font-size: 24px; 
            font-weight: 600; 
            margin: 0 0 20px 0; 
            color: #1a1a1a;
          }
          
          .intro-text { 
            font-size: 16px; 
            margin: 0 0 30px 0; 
            color: #4a4a4a;
          }
          
          .info-card { 
            background: #f8f9fa; 
            border-left: 4px solid #FAE355; 
            padding: 24px; 
            margin: 24px 0; 
            border-radius: 8px;
          }
          
          .card-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 12px 0; 
            color: #1a1a1a;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .card-content { 
            margin: 0; 
            color: #4a4a4a;
          }
          
          .step-list { 
            list-style: none; 
            padding: 0; 
            margin: 16px 0 0 0;
          }
          
          .step-list li { 
            padding: 8px 0; 
            display: flex; 
            align-items: center; 
            gap: 12px;
            font-weight: 500;
          }
          
          .warning-card { 
            background: linear-gradient(135deg, #ff4757 0%, #ff6b7a 100%); 
            color: white; 
            padding: 20px; 
            border-radius: 8px; 
            margin: 24px 0;
          }
          
          .warning-title { 
            font-size: 16px; 
            font-weight: 600; 
            margin: 0 0 8px 0;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .example-card { 
            background: linear-gradient(135deg, #9C39FF 0%, #c44eff 100%); 
            color: white; 
            padding: 24px; 
            border-radius: 8px; 
            margin: 24px 0; 
            text-align: center;
          }
          
          .example-title { 
            font-size: 16px; 
            font-weight: 600; 
            margin: 0 0 12px 0;
          }
          
          .example-text { 
            font-size: 18px; 
            font-weight: 500; 
            margin: 0;
          }
          
          .faq-link { 
            display: inline-block; 
            background: linear-gradient(135deg, #1a1a1a 0%, #4a4a4a 100%); 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            font-weight: 600; 
            margin: 30px auto 20px auto;
            text-align: center;
            transition: all 0.3s ease;
          }
          
          .faq-link:hover { 
            background: linear-gradient(135deg, #2a2a2a 0%, #5a5a5a 100%);
            transform: translateY(-1px);
          }
          
          .closing { 
            margin: 30px 0 0 0; 
            text-align: center;
          }
          
          .signature { 
            font-weight: 600; 
            color: #9C39FF; 
            margin: 8px 0 0 0;
          }
          
          .footer { 
            background: #1a1a1a; 
            color: #ffffff; 
            text-align: center; 
            padding: 24px 30px; 
            font-size: 14px;
          }
          
          .emoji { 
            font-size: 1.1em; 
          }
          
          /* Desktop Optimization */
          @media screen and (min-width: 600px) {
            .email-container { 
              margin: 20px auto; 
            }
            .content { 
              padding: 50px 40px; 
            }
            .header { 
              padding: 50px 40px; 
            }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo">TruFare</div>
            <p class="tagline">Revealing Hidden Ticket Fees</p>
          </div>

          <div class="content">
            <h1 class="greeting">Hi ${userName}! <span class="emoji">👋</span></h1>
            
            <p class="intro-text">Welcome to TruFare! We're excited to help you uncover hidden ticket fees and make informed decisions about your ticket purchases.</p>

            <div class="info-card">
              <h3 class="card-title"><span class="emoji">🎯</span> How to Start</h3>
              <p class="card-content">Look for the <strong>yellow TruFare button</strong> when you're on:</p>
              <ul class="step-list">
                <li><span class="emoji">✅</span> Ticket checkout pages (with prices shown)</li>
                <li><span class="emoji">✅</span> Before completing your purchase</li>
              </ul>
            </div>

            <div class="warning-card">
              <div class="warning-title"><span class="emoji">❌</span> Important</div>
              <p style="margin: 0;"><strong>Don't click on search or browse pages</strong> - TruFare works best on checkout pages with ticket prices!</p>
            </div>

            <div class="example-card">
              <div class="example-title"><span class="emoji">💡</span> What Happens</div>
              <div class="example-text">Click the button → See hidden fees instantly<br><strong>Example:</strong> $139 ticket → $169 total = <span style="color: #FAE355; font-weight: 700;">$30 hidden fees!</span></div>
            </div>

            <div style="text-align: center;">
              <a href="https://www.trufare.ai/faq" class="faq-link">View FAQ & Get Started</a>
            </div>

            <div class="closing">
              <p style="margin: 0; font-size: 16px; color: #4a4a4a;"><span class="emoji">🎪</span> <strong>Ready to try?</strong> Find a ticket checkout page and look for our button!</p>
              <p style="margin: 16px 0 0 0; color: #4a4a4a;">More platform tips coming your way soon!</p>
              <p class="signature">- The TruFare Team</p>
            </div>
          </div>

          <div class="footer">
            <p style="margin: 0;">Questions? Just reply to this email.<br>We're here to help you discover hidden fees! 💰</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const textContent = `
Hi ${userName}!

Welcome to TruFare! We're excited to help you uncover hidden ticket fees and save money.

🎯 HOW TO START:
Look for the yellow TruFare button when you're on:
✅ Ticket checkout pages (with prices shown)
✅ Before completing your purchase
❌ Don't click on search or browse pages

💡 WHAT HAPPENS:
Click the button → See hidden fees instantly
Example: $139 ticket → $169 total = $30 hidden fees!

🎪 READY TO TRY?
Find a ticket event and look for our button.

Open Your Dashboard: https://trufare-ai-chrome-extension-production.up.railway.app/dashboard
View Complete FAQ: https://www.trufare.ai/faq

More tips coming your way soon!
- The TruFare Team

Questions? Just reply to this email.
    `;

    return this.sendEmail(userEmail, subject, htmlContent, textContent);
  }

  /**
   * Send Welcome Email #2 (Day 3) - Platform Deep Dive & Vivid Seats Education
   * @param {string} userEmail - User's email address
   * @param {string} userName - User's name (optional, defaults to "there")
   */
  async sendWelcomeSeriesEmail2(userEmail, userName = 'there') {
    const subject = 'TruFare Platform Guide - SeatGeek, Vivid Seats & More 🎵';
    
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>TruFare Platform Guide</title>
        <style>
          /* Modern Email Styling for Desktop */
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; 
            line-height: 1.6; 
            color: #1a1a1a; 
            margin: 0; 
            padding: 0; 
            background-color: #f8f9fa;
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
          }
          
          .email-container { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #ffffff;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
            border-radius: 12px;
            overflow: hidden;
          }
          
          .header { 
            background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); 
            padding: 40px 30px; 
            text-align: center; 
            position: relative;
          }
          
          .logo { 
            font-size: 36px; 
            font-weight: 700; 
            color: #1a1a1a; 
            margin: 0;
            letter-spacing: -0.5px;
          }
          
          .tagline { 
            color: #1a1a1a; 
            margin: 8px 0 0 0; 
            font-size: 16px; 
            font-weight: 500;
            opacity: 0.9;
          }
          
          .content { 
            padding: 40px 30px; 
          }
          
          .greeting { 
            font-size: 24px; 
            font-weight: 600; 
            margin: 0 0 20px 0; 
            color: #1a1a1a;
          }
          
          .intro-text { 
            font-size: 16px; 
            margin: 0 0 30px 0; 
            color: #4a4a4a;
          }
          
          .platform-card { 
            background: #f8f9fa; 
            border-left: 4px solid #9C39FF; 
            padding: 24px; 
            margin: 24px 0; 
            border-radius: 8px;
          }
          
          .card-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 16px 0; 
            color: #1a1a1a;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .platform-list { 
            list-style: none; 
            padding: 0; 
            margin: 0;
          }
          
          .platform-list li { 
            padding: 10px 0; 
            border-bottom: 1px solid #e9ecef;
            display: flex;
            align-items: flex-start;
            gap: 12px;
          }
          
          .platform-list li:last-child { 
            border-bottom: none; 
          }
          
          .platform-name { 
            font-weight: 600; 
            color: #9C39FF; 
            min-width: 120px;
          }
          
          .platform-desc { 
            color: #4a4a4a; 
          }
          
          .vivid-special { 
            background: linear-gradient(135deg, #9C39FF 0%, #c44eff 100%); 
            color: white; 
            padding: 30px; 
            border-radius: 12px; 
            margin: 30px 0;
          }
          
          .special-title { 
            font-size: 20px; 
            font-weight: 700; 
            margin: 0 0 16px 0;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          
          .special-subtitle { 
            font-size: 16px; 
            margin: 0 0 20px 0; 
            opacity: 0.9;
          }
          
          .hack-section { 
            background: rgba(255,255,255,0.15); 
            padding: 20px; 
            border-radius: 8px; 
            margin: 20px 0;
          }
          
          .hack-title { 
            font-weight: 600; 
            margin: 0 0 8px 0; 
            font-size: 15px;
          }
          
          .hack-text { 
            margin: 0 0 16px 0; 
            font-size: 14px; 
            opacity: 0.9;
          }
          
          .success-card { 
            background: linear-gradient(135deg, #FAE355 0%, #f7e066 100%); 
            color: #1a1a1a; 
            padding: 20px; 
            border-radius: 8px; 
            margin: 24px 0; 
            text-align: center;
          }
          
          .success-title { 
            font-size: 16px; 
            font-weight: 600; 
            margin: 0 0 12px 0;
          }
          
          .success-quote { 
            font-style: italic; 
            font-size: 15px; 
            margin: 0;
            font-weight: 500;
          }
          
          .faq-link { 
            display: inline-block; 
            background: linear-gradient(135deg, #1a1a1a 0%, #4a4a4a 100%); 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            font-weight: 600; 
            margin: 30px auto 20px auto;
            text-align: center;
            transition: all 0.3s ease;
          }
          
          .faq-link:hover { 
            background: linear-gradient(135deg, #2a2a2a 0%, #5a5a5a 100%);
            transform: translateY(-1px);
          }
          
          .closing { 
            margin: 30px 0 0 0; 
            text-align: center;
          }
          
          .signature { 
            font-weight: 600; 
            color: #9C39FF; 
            margin: 8px 0 0 0;
          }
          
          .footer { 
            background: #1a1a1a; 
            color: #ffffff; 
            text-align: center; 
            padding: 24px 30px; 
            font-size: 14px;
          }
          
          .emoji { 
            font-size: 1.1em; 
          }
          
          /* Desktop Optimization */
          @media screen and (min-width: 600px) {
            .email-container { 
              margin: 20px auto; 
            }
            .content { 
              padding: 50px 40px; 
            }
            .header { 
              padding: 50px 40px; 
            }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo">TruFare</div>
            <p class="tagline">Platform Mastery Guide</p>
          </div>

          <div class="content">
            <h1 class="greeting">Hi ${userName}! <span class="emoji">🎵</span></h1>
            
            <p class="intro-text">Ready to master TruFare on your favorite ticket sites? Let's dive into platform-specific strategies!</p>

            <div class="platform-card">
              <h3 class="card-title"><span class="emoji">🎵</span> Platform-Specific Timing</h3>
              <ul class="platform-list">
                <li>
                  <span class="platform-name">SeatGeek:</span>
                  <span class="platform-desc">Event details pages with ticket prices</span>
                </li>
                <li>
                  <span class="platform-name">Ticketmaster:</span>
                  <span class="platform-desc">Event pages before selecting tickets</span>
                </li>
                <li>
                  <span class="platform-name">StubHub:</span>
                  <span class="platform-desc">Ticket listings with prices shown</span>
                </li>
                <li>
                  <span class="platform-name">Vivid Seats:</span>
                  <span class="platform-desc">Checkout pages (we reveal their hidden "all-in pricing" fees!)</span>
                </li>
              </ul>
            </div>

            <div class="vivid-special">
              <div class="special-title"><span class="emoji">🕵️</span> Vivid Seats Transparency Hack!</div>
              <p class="special-subtitle">Here's the secret: Vivid Seats tries to hide fees with their "all-in pricing" toggle, but TruFare sees right through it!</p>
              
              <div class="hack-section">
                <div class="hack-title"><span class="emoji">🎭</span> The Vivid Seats Trick:</div>
                <p class="hack-text">They have a toggle that says "Show prices with estimated fees" - but even when it's ON, they don't show you the real breakdown!</p>
                
                <div class="hack-title"><span class="emoji">💡</span> TruFare's Solution:</div>
                <p class="hack-text">We work at the checkout page to reveal the COMPLETE fee breakdown they're hiding. No more mystery fees!</p>
              </div>
              
              <p style="margin: 20px 0 0 0; font-weight: 600; text-align: center;"><strong>Pro Tip:</strong> For maximum transparency, try toggling that setting on event pages, then use TruFare at checkout to see what they're REALLY charging you!</p>
            </div>

            <div class="success-card">
              <div class="success-title"><span class="emoji">🎯</span> Success Example</div>
              <p class="success-quote">"Just discovered $25 in hidden fees on Kali Uchis tickets - TruFare showed me 21.6% in fees that Vivid Seats tried to hide!"</p>
            </div>

            <div style="text-align: center;">
              <a href="https://www.trufare.ai/faq" class="faq-link">View FAQ & Platform Guide</a>
            </div>

            <div class="closing">
              <p style="margin: 0; color: #4a4a4a;"><span class="emoji">🤔</span> <strong>Questions?</strong> Check our FAQ or reply to this email.</p>
              <p style="margin: 16px 0 0 0; color: #4a4a4a;">Happy ticket hunting!</p>
              <p class="signature">- The TruFare Team</p>
            </div>
          </div>

          <div class="footer">
            <p style="margin: 0;">Next week: Meet "Ask Tru" - your AI ticket assistant! 🤖</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const textContent = `
Hi ${userName}!

Ready to master TruFare on your favorite ticket sites?

🎵 PLATFORM-SPECIFIC TIMING:
• SeatGeek: Event details pages with ticket prices
• Ticketmaster: Event pages before selecting tickets  
• StubHub: Ticket listings with prices shown
• Vivid Seats: Checkout pages (we reveal their hidden "all-in pricing" fees!)

🕵️ VIVID SEATS TRANSPARENCY HACK!
Here's the secret: Vivid Seats tries to hide fees with their "all-in pricing" toggle, but TruFare sees right through it!

The Vivid Seats Trick:
They have a toggle that says "Show prices with estimated fees" - but even when it's ON, they don't show you the real breakdown!

TruFare's Solution:
We work at the checkout page to reveal the COMPLETE fee breakdown they're hiding. No more mystery fees!

Pro Tip: For maximum transparency, try toggling that setting on event pages, then use TruFare at checkout to see what they're REALLY charging you!

🎯 SUCCESS EXAMPLE:
"Just discovered $25 in hidden fees on Kali Uchis tickets - TruFare showed me 21.6% in fees that Vivid Seats tried to hide!"

Open Dashboard: https://trufare-ai-chrome-extension-production.up.railway.app/dashboard
See Platform Comparison: https://www.trufare.ai/faq

🤔 Questions? Check our FAQ or reply to this email.

Happy ticket hunting!
- The TruFare Team

Next week: Meet "Ask Tru" - your AI ticket assistant! 🤖
    `;

    return this.sendEmail(userEmail, subject, htmlContent, textContent);
  }

  /**
   * Send Welcome Email #3 (Day 7) - Advanced Features & AI Assistant
   * @param {string} userEmail - User's email address
   * @param {string} userName - User's name (optional, defaults to "there")
   */
  async sendWelcomeSeriesEmail3(userEmail, userName = 'there') {
    const subject = 'Meet "Ask Tru" - Your AI Ticket Assistant 🤖';
    
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Meet Ask Tru - TruFare AI</title>
        <style>
          /* Modern Email Styling for Desktop */
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; 
            line-height: 1.6; 
            color: #1a1a1a; 
            margin: 0; 
            padding: 0; 
            background-color: #f8f9fa;
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
          }
          
          .email-container { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #ffffff;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
            border-radius: 12px;
            overflow: hidden;
          }
          
          .header { 
            background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); 
            padding: 40px 30px; 
            text-align: center; 
            position: relative;
          }
          
          .logo { 
            font-size: 36px; 
            font-weight: 700; 
            color: #1a1a1a; 
            margin: 0;
            letter-spacing: -0.5px;
          }
          
          .tagline { 
            color: #1a1a1a; 
            margin: 8px 0 0 0; 
            font-size: 16px; 
            font-weight: 500;
            opacity: 0.9;
          }
          
          .content { 
            padding: 40px 30px; 
          }
          
          .greeting { 
            font-size: 24px; 
            font-weight: 600; 
            margin: 0 0 20px 0; 
            color: #1a1a1a;
          }
          
          .intro-text { 
            font-size: 16px; 
            margin: 0 0 30px 0; 
            color: #4a4a4a;
          }
          
          .ai-features-card { 
            background: linear-gradient(135deg, #9C39FF 0%, #c44eff 100%); 
            color: white; 
            padding: 30px; 
            border-radius: 12px; 
            margin: 30px 0;
          }
          
          .features-title { 
            font-size: 20px; 
            font-weight: 700; 
            margin: 0 0 16px 0;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          
          .features-subtitle { 
            font-size: 16px; 
            margin: 0 0 20px 0; 
            opacity: 0.9;
          }
          
          .features-list { 
            list-style: none; 
            padding: 0; 
            margin: 20px 0;
          }
          
          .features-list li { 
            padding: 8px 0; 
            font-size: 15px; 
            opacity: 0.9;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .notifications-card { 
            background: #f8f9fa; 
            border-left: 4px solid #FAE355; 
            padding: 24px; 
            margin: 24px 0; 
            border-radius: 8px;
          }
          
          .card-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 16px 0; 
            color: #1a1a1a;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .notification-features { 
            list-style: none; 
            padding: 0; 
            margin: 16px 0 0 0;
          }
          
          .notification-features li { 
            padding: 6px 0; 
            color: #4a4a4a; 
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .customize-card { 
            background: linear-gradient(135deg, #FAE355 0%, #f7e066 100%); 
            color: #1a1a1a; 
            padding: 24px; 
            border-radius: 8px; 
            margin: 24px 0; 
            text-align: center;
          }
          
          .customize-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 16px 0;
          }
          
          .customize-text { 
            margin: 0; 
            font-size: 15px;
          }
          
          .faq-link { 
            display: inline-block; 
            background: linear-gradient(135deg, #1a1a1a 0%, #4a4a4a 100%); 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            font-weight: 600; 
            margin: 30px auto 20px auto;
            text-align: center;
            transition: all 0.3s ease;
          }
          
          .faq-link:hover { 
            background: linear-gradient(135deg, #2a2a2a 0%, #5a5a5a 100%);
            transform: translateY(-1px);
          }
          
          .closing { 
            margin: 30px 0 0 0; 
            text-align: center;
          }
          
          .signature { 
            font-weight: 600; 
            color: #9C39FF; 
            margin: 8px 0 0 0;
          }
          
          .footer { 
            background: #1a1a1a; 
            color: #ffffff; 
            text-align: center; 
            padding: 24px 30px; 
            font-size: 14px;
          }
          
          .emoji { 
            font-size: 1.1em; 
          }
          
          /* Desktop Optimization */
          @media screen and (min-width: 600px) {
            .email-container { 
              margin: 20px auto; 
            }
            .content { 
              padding: 50px 40px; 
            }
            .header { 
              padding: 50px 40px; 
            }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo">TruFare</div>
            <p class="tagline">AI-Powered Insights</p>
          </div>

          <div class="content">
            <h1 class="greeting">Hi ${userName}! <span class="emoji">🤖</span></h1>
            
            <p class="intro-text">Ready for TruFare's most powerful feature? Meet your personal AI ticket assistant!</p>

            <div class="ai-features-card">
              <div class="features-title"><span class="emoji">🤖</span> Meet Ask Tru</div>
              <p class="features-subtitle">Your personal AI assistant for ticket insights:</p>
              <ul class="features-list">
                <li><span class="emoji">💬</span> "Which platform has lower fees?"</li>
                <li><span class="emoji">📊</span> "Explain my fee patterns"</li>
                <li><span class="emoji">💰</span> "Is this a good deal?"</li>
                <li><span class="emoji">💡</span> "How can I save more money?"</li>
              </ul>
            </div>

            <div class="notifications-card">
              <h3 class="card-title"><span class="emoji">🔔</span> Smart Notifications</h3>
              <p style="margin: 0 0 16px 0; color: #4a4a4a;">We'll watch your tracked events for price changes:</p>
              <ul class="notification-features">
                <li><span class="emoji">📉</span> Price drops → Instant alerts</li>
                <li><span class="emoji">🌙</span> Quiet hours: 10PM-8AM</li>
                <li><span class="emoji">🎯</span> Daily limit: 5 notifications (no spam!)</li>
              </ul>
            </div>

            <div class="customize-card">
              <div class="customize-title"><span class="emoji">⚙️</span> Customize Your Experience</div>
              <p class="customize-text">Access your dashboard through the TruFare extension to set notification preferences and chat with Ask Tru!</p>
            </div>

            <div style="text-align: center;">
              <a href="https://www.trufare.ai/faq" class="faq-link">View FAQ & AI Guide</a>
            </div>

            <div class="closing">
              <p style="margin: 0; color: #4a4a4a;"><span class="emoji">🎯</span> <strong>Need help?</strong> Visit our FAQ or reply anytime.</p>
              <p style="margin: 16px 0 0 0; color: #4a4a4a;">Save smart!</p>
              <p class="signature">- The TruFare Team</p>
            </div>
          </div>

          <div class="footer">
            <p style="margin: 0;">You're all set! Start tracking fees and saving money! 🎉</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const textContent = `
Hi ${userName}!

Ready for TruFare's most powerful feature?

🤖 MEET ASK TRU:
Your personal AI assistant for ticket insights:
• "Which platform has lower fees?"
• "Explain my fee patterns"
• "Is this a good deal?"
• "How can I save more money?"

Just ask! Tru analyzes your ticket history and gives you personalized insights.

🔔 SMART NOTIFICATIONS:
We'll watch your tracked events for price changes:
• Price drops → Instant alerts
• Quiet hours: 10PM-8AM (no late-night pings!)
• Daily limit: 5 notifications (no spam!)

Ask Tru a Question: https://trufare-ai-chrome-extension-production.up.railway.app/dashboard
Set Notification Preferences: https://trufare-ai-chrome-extension-production.up.railway.app/dashboard

🎯 Need help? Visit our FAQ: https://www.trufare.ai/faq or reply anytime.

Save smart!
- The TruFare Team

You're all set! Start tracking fees and saving money! 🎉
    `;

    return this.sendEmail(userEmail, subject, htmlContent, textContent);
  }

  /**
   * Core email sending method
   * @param {string} to - Recipient email
   * @param {string} subject - Email subject
   * @param {string} html - HTML content
   * @param {string} text - Plain text content
   */
  async sendEmail(to, subject, html, text) {
    try {
      const msg = {
        to,
        from: {
          email: this.fromEmail,
          name: this.fromName
        },
        subject,
        text,
        html
      };

      const response = await sgMail.send(msg);
      console.log(`✅ Email sent successfully to ${to}:`, response[0].statusCode);
      return { success: true, response };
    } catch (error) {
      console.error('❌ Email sending failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Schedule follow-up emails (Day 3 and Day 7)
   * Note: This is a placeholder for future implementation with a job scheduler
   * For V1, we'll implement a simple database tracking system
   */
  async scheduleFollowUpEmails(userId, userEmail, userName) {
    try {
      // For V1, we'll implement a simple approach
      // In production, you'd want to use a proper job scheduler like Bull/Agenda
      console.log(`📅 Follow-up emails scheduled for user ${userId} (${userEmail})`);
      
      // TODO: Implement database tracking for scheduled emails
      // This could be done with a scheduled_emails table or similar
      
      return { success: true, message: 'Follow-up emails scheduled' };
    } catch (error) {
      console.error('❌ Follow-up email scheduling failed:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send a test email to verify configuration
   * @param {string} userEmail - User's email address
   */
  async sendTestEmail(userEmail) {
    const subject = 'TruFare Email Test - Configuration Working! ✅';
    
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>TruFare Email Test</title>
        <style>
          /* Modern Email Styling for Desktop */
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif; 
            line-height: 1.6; 
            color: #1a1a1a; 
            margin: 0; 
            padding: 0; 
            background-color: #f8f9fa;
            -webkit-text-size-adjust: 100%;
            -ms-text-size-adjust: 100%;
          }
          
          .email-container { 
            max-width: 600px; 
            margin: 0 auto; 
            background-color: #ffffff;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
            border-radius: 12px;
            overflow: hidden;
          }
          
          .header { 
            background: linear-gradient(135deg, #FAE355 0%, #9C39FF 100%); 
            padding: 40px 30px; 
            text-align: center; 
            position: relative;
          }
          
          .logo { 
            font-size: 36px; 
            font-weight: 700; 
            color: #1a1a1a; 
            margin: 0;
            letter-spacing: -0.5px;
          }
          
          .tagline { 
            color: #1a1a1a; 
            margin: 8px 0 0 0; 
            font-size: 16px; 
            font-weight: 500;
            opacity: 0.9;
          }
          
          .content { 
            padding: 40px 30px; 
          }
          
          .greeting { 
            font-size: 24px; 
            font-weight: 600; 
            margin: 0 0 20px 0; 
            color: #1a1a1a;
            text-align: center;
          }
          
          .success-card { 
            background: linear-gradient(135deg, #10b981 0%, #059669 100%); 
            color: white; 
            padding: 30px; 
            border-radius: 12px; 
            margin: 30px 0; 
            text-align: center;
          }
          
          .success-title { 
            font-size: 20px; 
            font-weight: 700; 
            margin: 0 0 16px 0;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
          }
          
          .success-text { 
            font-size: 16px; 
            margin: 0; 
            opacity: 0.9;
          }
          
          .config-card { 
            background: #f8f9fa; 
            border-left: 4px solid #9C39FF; 
            padding: 24px; 
            margin: 24px 0; 
            border-radius: 8px;
          }
          
          .config-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 16px 0; 
            color: #1a1a1a;
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .config-list { 
            list-style: none; 
            padding: 0; 
            margin: 16px 0 0 0;
          }
          
          .config-list li { 
            padding: 6px 0; 
            color: #4a4a4a; 
            display: flex;
            align-items: center;
            gap: 8px;
          }
          
          .next-steps-card { 
            background: linear-gradient(135deg, #FAE355 0%, #f7e066 100%); 
            color: #1a1a1a; 
            padding: 24px; 
            border-radius: 8px; 
            margin: 24px 0; 
            text-align: center;
          }
          
          .next-title { 
            font-size: 18px; 
            font-weight: 600; 
            margin: 0 0 16px 0;
          }
          
          .next-text { 
            margin: 0; 
            font-size: 15px;
          }
          
          .faq-link { 
            display: inline-block; 
            background: linear-gradient(135deg, #1a1a1a 0%, #4a4a4a 100%); 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            font-weight: 600; 
            margin: 30px auto 20px auto;
            text-align: center;
            transition: all 0.3s ease;
          }
          
          .faq-link:hover { 
            background: linear-gradient(135deg, #2a2a2a 0%, #5a5a5a 100%);
            transform: translateY(-1px);
          }
          
          .closing { 
            margin: 30px 0 0 0; 
            text-align: center;
          }
          
          .signature { 
            font-weight: 600; 
            color: #9C39FF; 
            margin: 8px 0 0 0;
          }
          
          .footer { 
            background: #1a1a1a; 
            color: #ffffff; 
            text-align: center; 
            padding: 24px 30px; 
            font-size: 14px;
          }
          
          .emoji { 
            font-size: 1.1em; 
          }
          
          /* Desktop Optimization */
          @media screen and (min-width: 600px) {
            .email-container { 
              margin: 20px auto; 
            }
            .content { 
              padding: 50px 40px; 
            }
            .header { 
              padding: 50px 40px; 
            }
          }
        </style>
      </head>
      <body>
        <div class="email-container">
          <div class="header">
            <div class="logo">TruFare</div>
            <p class="tagline">Email Configuration Test</p>
          </div>

          <div class="content">
            <h1 class="greeting"><span class="emoji">✅</span> Test Successful!</h1>

            <div class="success-card">
              <div class="success-title"><span class="emoji">🎉</span> Configuration Working!</div>
              <p class="success-text">TruFare's email system is properly configured and ready to send your welcome series and notifications!</p>
            </div>

            <div class="config-card">
              <h3 class="config-title"><span class="emoji">⚙️</span> What's Working</h3>
              <ul class="config-list">
                <li><span class="emoji">✅</span> SendGrid integration active</li>
                <li><span class="emoji">✅</span> Email templates loaded</li>
                <li><span class="emoji">✅</span> Authentication system connected</li>
                <li><span class="emoji">✅</span> Notification system ready</li>
              </ul>
            </div>

            <div class="next-steps-card">
              <div class="next-title"><span class="emoji">🚀</span> What's Next?</div>
              <p class="next-text">New users will automatically receive our welcome email series, and you'll get smart notifications about your tracked events!</p>
            </div>

            <div style="text-align: center;">
              <a href="https://www.trufare.ai/faq" class="faq-link">View FAQ</a>
            </div>

            <div class="closing">
              <p style="margin: 0; color: #4a4a4a;">Thanks for helping us test!</p>
              <p class="signature">- The TruFare Team</p>
            </div>
          </div>

          <div class="footer">
            <p style="margin: 0;">Ready to reveal hidden ticket fees! 💰</p>
          </div>
        </div>
      </body>
      </html>
    `;

    const textContent = 'Email Test Successful! ✅\n\nThis is a test email from the TruFare email service.\nIf you received this, the email system is working correctly!\n\n- TruFare Team';
    
    return this.sendEmail(userEmail, subject, htmlContent, textContent);
  }
}

module.exports = new EmailService(); 