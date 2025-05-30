# Anthropic Claude API Setup Guide (Proactive Plan V1)

This guide details setting up and securing Anthropic Claude API credentials for TruFare Version 1, specifically for powering the conversational AI assistant. It aligns with the "TruFare Extension v1: Proactive & Preventative Implementation Plan."

**V1 Model Choice:** The primary model for V1 is **Anthropic Claude Sonnet 3.5**, as outlined in the PRD and Tech Stack documents. This provides superior data analysis, financial reasoning, and cost-effectiveness for user queries related to event tickets and fee analysis.

## Step 1: Create an Anthropic Account

1.  Go to the [Anthropic Console website](https://console.anthropic.com/).
2.  Sign up for an account (e.g., using email or Google account).
3.  Verify your email address if prompted.

## Step 2: Access API Keys

1.  Log in to your [Anthropic Console account](https://console.anthropic.com/).
2.  Navigate to the [API Keys section](https://console.anthropic.com/settings/keys).
3.  Click "Create Key."
4.  Name your key descriptively (e.g., "TruFare V1 Backend Key").
5.  **Crucial:** Copy your API key immediately and store it in a secure password manager or secrets vault. **Anthropic will only show you the full key once.**

## Step 3: Set Up Billing & Usage Limits

1.  Navigate to the [Billing section](https://console.anthropic.com/settings/billing) in your Anthropic Console.
2.  Add a payment method. API usage beyond the free tier (if any) incurs costs.
3.  Set appropriate **usage limits** to manage costs proactively and prevent unexpected charges. This is a key proactive step.
4.  Review Anthropic's current pricing for Claude Sonnet 3.5.

## Step 4: Securely Configure API Key for Backend Usage

**Security Precaution:** The Anthropic API key is a powerful secret and **must never** be embedded directly in the browser extension's frontend code (content scripts, UI components) or committed to version control.

1.  **Backend Environment Variable:** The API key will be used by your backend service (e.g., Supabase Edge Function) that handles requests to the Anthropic Claude API.
2.  Add your Anthropic API key to your backend's environment variable configuration:
    *   Create or update the `.env` file in your `/backend` directory (ensure this file is in `.gitignore`):
        ```
        ANTHROPIC_API_KEY=your_copied_anthropic_api_key
        # Other backend environment variables like SUPABASE_URL, JWT_SECRET etc.
        ```
    *   If deploying to a platform like Supabase Edge Functions, configure `ANTHROPIC_API_KEY` as a secret/environment variable in the Supabase dashboard settings for that function.
3.  **Proactive Plan Alignment (Phase 1.5):** Ensure your backend implements `dotenv` preloading (if running locally via Node.js outside Supabase functions) and has a mechanism to validate that critical environment variables like `ANTHROPIC_API_KEY` are loaded correctly at startup.

## Step 5: Testing Your API Key (from Backend)

Test your API key integration from your backend service, not directly from a client-side script exposed to users.

1.  **Backend Test Function:** Create a simple test function or endpoint in your backend (e.g., a Supabase Edge Function) that uses the `ANTHROPIC_API_KEY` from its environment to make a basic call to the Anthropic Claude API.
    ```javascript
    // Example for a Supabase Edge Function (ensure '@anthropic-ai/sdk' npm package is a dependency)
    // import Anthropic from '@anthropic-ai/sdk';
    // const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });

    // async function handleRequest(req) {
    //   try {
    //     const message = await anthropic.messages.create({
    //       model: "claude-3-5-sonnet-20241022", // Claude Sonnet 3.5
    //       max_tokens: 100,
    //       messages: [{ role: "user", content: "Hello from TruFare backend test!" }],
    //     });
    //     console.log("Anthropic Claude API test successful from backend:", message.content[0].text);
    //     return new Response(JSON.stringify({ response: message.content[0].text }), { headers: { "Content-Type": "application/json" } });
    //   } catch (error) {
    //     console.error("Anthropic Claude API test failed from backend:", error);
    //     return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
    //   }
    // }
    ```
    *(Note: Adapt this example to your specific backend setup, e.g., Node.js with `@anthropic-ai/sdk` npm package)*
2.  Invoke this test function/endpoint to confirm connectivity and authentication with Anthropic Claude.

## Security Best Practices (V1 Proactive Focus)

1.  **Backend-Only Usage:** Reiterate: API key is **only** for backend server-side use. The extension frontend communicates with your backend, which then calls Anthropic Claude.
2.  **Environment Variables:** Sole method for storing the API key for the backend.
3.  **Least Privilege for API Key:** Use API keys with minimal required permissions if Anthropic supports scoped keys.
4.  **Regular Key Rotation:** Consider rotating your API key periodically (e.g., every 90 days or if a compromise is suspected) and update it in your backend environment configuration.
5.  **Backend Rate Limiting/Throttling:** Your backend API endpoint that calls Anthropic should implement its own rate limiting to prevent abuse from individual extension users flooding the Anthropic API via your service.

## Cost Management (V1 Proactive Focus)

1.  **Strict Usage Limits:** Enforce limits in your Anthropic Console billing settings.
2.  **Monitor Usage:** Regularly check the [Anthropic Console usage dashboard](https://console.anthropic.com/settings/usage).
3.  **Optimize Prompts & Tokens:** Design prompts to be efficient. Be mindful of conversation history length to manage token consumption per API call.
4.  **Consider Caching (Future Optimization):** For very common, non-personalized queries, caching responses on your backend could be a V2+ optimization.

## Troubleshooting

*   **Authentication Errors (401):** Double-check the API key is correctly set in your backend's environment. Ensure the key is active and has not been revoked.
*   **Rate Limit Errors (429):** Your backend may be hitting Anthropic's rate limits. Implement exponential backoff in your backend retry logic. Check your Anthropic Console account tier for specific limits.
*   **Billing Issues (402):** Ensure your payment method is valid and usage limits haven't been unexpectedly hit.
*   Refer to the official [Anthropic API documentation](https://docs.anthropic.com/) for detailed error codes and solutions.

## Claude Sonnet 3.5 Specific Benefits for TruFare

*   **Superior Data Analysis:** Excellent at analyzing patterns in ticket pricing and fee structures
*   **Financial Reasoning:** Better understanding of complex pricing calculations and fee categorizations
*   **Structured Responses:** More reliable JSON formatting for consistent UI updates
*   **Cost Effectiveness:** Generally more cost-effective than GPT-4 for similar quality responses
*   **Lower Latency:** Faster response times for better user experience

**(Note on Alternatives for V1):** While OpenAI GPT-4 Turbo remains available as an alternative, the V1 plan prioritizes Anthropic Claude Sonnet 3.5 for its superior performance in financial data analysis and cost-effectiveness. If a switch is considered, the existing OpenAI setup documentation can be referenced for backend integration patterns. 