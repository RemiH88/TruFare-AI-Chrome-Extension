# TruFare Backend API: Custom Domain Setup Plan (V1)

This document outlines the considerations and steps for setting up a custom domain for the TruFare backend APIs, hosted on Supabase. This is aligned with the "TruFare Extension v1: Proactive & Preventative Implementation Plan" and assumes the primary landing page domain (e.g., `trufare.ai`) is already configured and operational separately.

**V1 Consideration:** While using a custom domain for APIs (e.g., `api.trufare.ai`) provides better branding and a more professional feel, for the initial V1 launch, using the default Supabase-provided domain (e.g., `your-project-ref.supabase.co`) is perfectly acceptable and simpler to manage. This document outlines the steps should a custom API domain be pursued now or in a near-future iteration.

## 1. Rationale for a Custom API Domain

*   **Branding:** Reinforces the TruFare brand in all interactions.
*   **Professionalism:** Presents a more polished and official API endpoint.
*   **Flexibility:** Allows for easier migration of backend services in the future without changing the public-facing API URL, if necessary (though this is less of a concern with a BaaS like Supabase initially).
*   **Consistency:** If other services under the `trufare.ai` domain exist or are planned.

## 2. Prerequisites

1.  **Registered Domain Name:** You must own and have administrative access to the parent domain (e.g., `trufare.ai`). This is already satisfied.
2.  **Supabase Project:** Your TruFare backend Supabase project must be active.
3.  **Supabase Plan:** Setting up custom domains with Supabase typically requires a paid plan. Verify the current plan's capabilities regarding custom domains.
4.  **DNS Management Access:** Access to the DNS settings for your domain (`trufare.ai`) through your domain registrar or DNS provider (e.g., GoDaddy, Cloudflare, Namecheap).

## 3. Planning & Decisions

1.  **Choose a Subdomain:** Select a subdomain for your API. Common choices include:
    *   `api.trufare.ai` (Recommended for clarity)
    *   `backend.trufare.ai`
    *   `services.trufare.ai`
2.  **Confirm Supabase Custom Domain Feature:** Log in to your Supabase dashboard, navigate to your project settings, and locate the "Custom Domains" section. Review the instructions and requirements provided by Supabase.

## 4. Implementation Steps

These steps are based on typical Supabase custom domain setup procedures. Always refer to the official Supabase documentation for the most current and detailed instructions.

1.  **Add Custom Domain in Supabase:**
    *   In your Supabase project dashboard, go to `Project Settings` -> `Custom Domains`.
    *   Enter the chosen subdomain (e.g., `api.trufare.ai`).
    *   Supabase will provide you with one or more DNS records (usually a CNAME or A record target) that you need to configure with your DNS provider.

2.  **Configure DNS Records with Your Provider:**
    *   Log in to your domain registrar or DNS hosting provider's control panel.
    *   Navigate to the DNS management section for `trufare.ai`.
    *   Create the required DNS record(s) as specified by Supabase:
        *   **If CNAME:** Create a CNAME record where the "Host" or "Name" is your chosen subdomain (e.g., `api`) and the "Value" or "Points to" is the target provided by Supabase (e.g., `your-project-ref.supabase.co` or a specific endpoint they provide for custom domains).
        *   **If A Record:** Create an A record pointing to the IP address provided by Supabase (less common for this type of service but possible).
    *   Set the TTL (Time To Live) for the record. A lower TTL can help with faster propagation during setup, but a standard TTL can be used.

3.  **Verify DNS Propagation:**
    *   DNS changes can take some time to propagate globally (from a few minutes to 48 hours, though typically much faster).
    *   You can use online DNS checker tools (e.g., `dnschecker.org`) to see if the new record is propagating.

4.  **Activate Custom Domain in Supabase:**
    *   Once Supabase detects that the DNS records are correctly configured and propagated, they will typically finalize the setup on their end.
    *   Supabase will also provision an SSL/TLS certificate for your custom API domain, ensuring secure HTTPS connections.

5.  **Update Extension Configuration:**
    *   **Critical Step:** Once the custom API domain is active and working (test it by trying to access a known public Supabase endpoint via your new custom domain, e.g., `https://api.trufare.ai/rest/v1/...` if using REST, or check the health endpoint if available).
    *   Modify your browser extension's configuration (e.g., in your `.env` files or configuration scripts that define the backend API base URL) to use the new custom domain (e.g., `https://api.trufare.ai`) instead of the default Supabase URL.
    *   **Proactive V1 Consideration:** Ensure this API base URL is easily configurable and not hardcoded in multiple places to simplify this update.

6.  **Thorough Testing:**
    *   After updating the extension, perform comprehensive end-to-end testing of all features that interact with the backend API (authentication, event tracking, dashboard data, AI chat) to ensure everything works correctly with the new custom API domain.
    *   Pay close attention to CORS (Cross-Origin Resource Sharing) policies. Supabase usually handles this well for custom domains, but it's good to be aware if any issues arise.

## 5. Fallback & Troubleshooting

*   **Incorrect DNS Records:** Double-check that the DNS records exactly match what Supabase provided. Typos are common.
*   **Propagation Delays:** Be patient, as DNS propagation can take time.
*   **Supabase Documentation:** Always refer to the latest Supabase official documentation for custom domains, as procedures can evolve.
*   **Supabase Support:** If issues persist, contact Supabase support.
*   **Reverting (If Necessary):** If major issues occur, you can temporarily revert your extension's configuration to use the default Supabase URL while troubleshooting the custom domain.

## 6. Security Considerations for Custom API Domain

*   **SSL/TLS:** Supabase manages the SSL certificate for your custom domain, ensuring HTTPS.
*   **DNS Security:** Ensure your domain registrar/DNS provider account has strong security (e.g., two-factor authentication) to prevent unauthorized changes to your DNS records.

This plan provides a structured approach to setting up a custom domain for your TruFare backend APIs. Remember to proceed methodically and test thoroughly at each stage. 