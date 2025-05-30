# Required Credentials for TruFare (Proactive Plan V1)

This document lists all the credentials and API keys anticipated for the TruFare browser extension project (Version 1). It serves as a template and guide for gathering necessary secrets. **No actual credential values should be stored in this document.**

## When Credentials Are Needed

These credentials will typically be required at different stages, primarily:
1.  During initial backend setup (Phase 1 of the Proactive Implementation Plan).
2.  When configuring third-party services like Google OAuth and AI model APIs.
3.  Before deploying and testing integrated features that rely on these external services.

## Required Credentials (V1 Focus)

### 1. Supabase Credentials

These are essential for the core backend infrastructure.

*   **Supabase Project URL**
    *   Description: The unique base URL for your Supabase project.
    *   How to obtain: Supabase Dashboard → Project Settings → API → URL.
    *   Where used: Backend API connections, database access via Supabase client libraries.

*   **Supabase Anonymous Key (anon key)**
    *   Description: Publicly exposable API key used for client-side requests, often for unauthenticated interactions or as part of the initial auth flow.
    *   How to obtain: Supabase Dashboard → Project Settings → API → Project API keys → `anon` `public`.
    *   Where used: Frontend extension for interacting with Supabase, RLS policies will control access.

*   **Supabase Service Role Key (service_role key)**
    *   Description: A private, admin-level API key for backend server-to-server interactions that need to bypass Row Level Security (RLS).
    *   How to obtain: Supabase Dashboard → Project Settings → API → Project API keys → `service_role` `secret`.
    *   ⚠️ **Security Note:** CRITICAL. Never expose this key in client-side code or commit it to version control. Store securely as a backend environment variable.
    *   Where used: Backend serverless functions or scripts requiring privileged database access.

*   **Supabase Connection String for MCP (if using Cursor MCP)**
    *   Description: Full database connection string (URI format) for tools like Model Context Protocol (MCP) used by Cursor.
    *   How to obtain: Supabase Dashboard → Project Settings → Database → Connection string → URI (ensure it includes the password).
    *   Where used: `.cursor/mcp.json` configuration for Cursor AI features.

### 2. Google OAuth Credentials

For enabling Google Sign-In.

*   **Google Client ID**
    *   Description: Public identifier for your application registered with Google Cloud Console for OAuth 2.0.
    *   How to obtain: Google Cloud Console → APIs & Services → Credentials → Create Credentials → OAuth client ID. Configure Authorized JavaScript origins and Redirect URIs (e.g., `https://<your-supabase-project-ref>.supabase.co/auth/v1/callback`, and `chrome-extension://<your-extension-id>`).
    *   Where used: Frontend extension authentication flow, Supabase Auth configuration.

*   **Google Client Secret**
    *   Description: Secret key paired with the Google Client ID, used for server-side verification of the OAuth flow.
    *   How to obtain: Provided alongside the Client ID in Google Cloud Console.
    *   ⚠️ **Security Note:** CRITICAL. Never expose this key in client-side code. Store securely as a backend environment variable and configure it in Supabase Auth settings.
    *   Where used: Backend server-side during the OAuth token exchange, configured within Supabase Auth provider settings.

### 3. AI Model API Keys

For the conversational AI assistant (primary is Anthropic Claude for V1).

*   **Anthropic API Key**
    *   Description: Authentication key for accessing Anthropic Claude API (Claude Sonnet 3.5).
    *   How to obtain: [Anthropic Console](https://console.anthropic.com/settings/keys).
    *   ⚠️ **Security Note:** CRITICAL. Store securely as a backend environment variable (e.g., `ANTHROPIC_API_KEY`). All API calls to Anthropic should be proxied through your backend.
    *   Where used: Backend service that handles AI chat requests.

*   **OpenAI API Key (Alternative)**
    *   Description: Authentication key for accessing OpenAI API (e.g., GPT-4 Turbo) if chosen as an alternative.
    *   How to obtain: [OpenAI API Keys page](https://platform.openai.com/account/api-keys).
    *   ⚠️ **Security Note:** CRITICAL. Store securely as a backend environment variable (e.g., `OPENAI_API_KEY`). Proxy calls through your backend.
    *   Where used: Backend service for AI chat if using OpenAI.

### 4. External Service API Keys (for Official API Extraction Strategies - V1)

For directly fetching data from ticketing platforms via their official APIs, as planned in Phase 6 (Advanced Extraction) of the V1 Proactive Plan.

*   **SeatGeek API Key (Client ID)**
    *   Purpose: Used by the backend API client (`/backend/api_clients/seatgeek.js` or similar) to fetch event/pricing data from SeatGeek's official API.
    *   Obtaining: Register on the [SeatGeek Developer Platform](https://developer.seatgeek.com/) (or platform.seatgeek.com).
    *   ⚠️ **Security Note:** Store securely as a backend environment variable (e.g., `SEATGEEK_CLIENT_ID`). Backend proxies these calls.
    *   Where used: Backend service implementing the `SeatGeekApiStrategy`.

*   **Ticketmaster API Key (Consumer Key)**
    *   Purpose: Used by the backend API client (`/backend/api_clients/ticketmaster.js` or similar) to fetch event/pricing data from Ticketmaster's official Discovery API.
    *   Obtaining: Register on the [Ticketmaster Developer Portal](https://developer.ticketmaster.com/).
    *   ⚠️ **Security Note:** Store securely as a backend environment variable (e.g., `TICKETMASTER_API_KEY`). Backend proxies these calls.
    *   Where used: Backend service implementing the `TicketmasterApiStrategy`.

### 5. Domain Name System (DNS) Management Access (If using a custom API domain)

This is relevant if you decide to set up a custom domain for your backend APIs (e.g., `api.trufare.ai`) as outlined in `Documentation/backend_api_domain_setup_v1.md`. Your landing page domain (`trufare.ai`) is already sorted.

*   **DNS Provider Access Credentials**
    *   Description: Login credentials for the service that manages DNS records for your `trufare.ai` domain (e.g., Namecheap, Cloudflare, GoDaddy).
    *   How to obtain: From your domain registrar or DNS hosting service.
    *   ⚠️ **Security Note:** Access to DNS settings is highly sensitive. Secure these credentials rigorously.
    *   Where used: To create CNAME or A records for pointing a subdomain (e.g., `api.trufare.ai`) to your Supabase backend services, as per Supabase custom domain setup instructions.

### 6. Payment Processing Credentials (Optional / Future V1+)

These are **not strictly required for the initial core V1 launch** as per the proactive plan (which focuses on fee detection and AI assistance) but are listed for future consideration if monetization features are added.

*   **Stripe API Keys (Publishable and Secret)**
    *   Description: For processing payments if implementing paid features or subscriptions.
    *   How to obtain: Stripe Dashboard → Developers → API keys.
    *   ⚠️ **Security Note:** The secret key is highly sensitive and for backend use only.
    *   Where used: Future payment processing integration.

*   **Stripe Webhook Secret**
    *   Description: For securely verifying events sent from Stripe to your backend webhook endpoints.
    *   How to obtain: Stripe Dashboard → Developers → Webhooks, when setting up an endpoint.
    *   ⚠️ **Security Note:** For backend use only.
    *   Where used: Future secure handling of Stripe events.

## Security Best Practices for All Credentials

1.  **NEVER commit credentials directly into the git repository.**
2.  Utilize `.env` files for local development. Ensure `.env` is listed in `.gitignore`.
3.  Use platform-provided secrets management for production environments (e.g., Supabase Vault, GitHub Actions secrets, environment variables in hosting platforms).
4.  Implement a key rotation policy, especially for highly sensitive keys, according to security best practices.
5.  Adhere to the principle of least privilege when creating API keys or assigning permissions.

## Provisioning and Validation

*   **Secure Sharing:** When these credentials need to be shared with team members or for CI/CD setups, use a secure method (e.g., password manager sharing, encrypted communication).
*   **Validation:** Before fully integrating, set up a simple test or script to validate that each credential/API key is working correctly with its respective service (e.g., a basic Supabase client connection, a simple Anthropic Claude API call from the backend).

This template provides a comprehensive list for TruFare V1. Adjust as needed based on the final V1 feature set and technology choices. 