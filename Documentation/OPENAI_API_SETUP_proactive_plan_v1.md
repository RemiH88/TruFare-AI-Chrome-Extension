# OpenAI API Setup Guide (Proactive Plan V1)

This guide details setting up and securing OpenAI API credentials for TruFare Version 1, specifically for powering the conversational AI assistant. It aligns with the "TruFare Extension v1: Proactive & Preventative Implementation Plan."

**V1 Model Choice:** The primary model for V1 is **OpenAI GPT-4 Turbo** (or its latest iteration, e.g., **GPT-4o**), as outlined in the PRD and Tech Stack documents. This provides a strong balance of conversational ability, reasoning, and up-to-date knowledge for user queries related to event tickets.

## Step 1: Create an OpenAI Account

1.  Go to the [OpenAI Platform website](https://platform.openai.com/signup).
2.  Sign up for an account (e.g., using email, Google, or Microsoft account).
3.  Verify your email address if prompted.

## Step 2: Access API Keys

1.  Log in to your [OpenAI Platform account](https://platform.openai.com/).
2.  Navigate to the [API keys section](https://platform.openai.com/account/api-keys).
3.  Click "+ Create new secret key."
4.  Name your key descriptively (e.g., "TruFare V1 Backend Key").
5.  **Crucial:** Copy your API key immediately and store it in a secure password manager or secrets vault. **OpenAI will only show you the full key once.**

## Step 3: Set Up Billing & Usage Limits

1.  Navigate to the [Billing section](https://platform.openai.com/account/billing/overview) in your OpenAI account.
2.  Add a payment method. API usage beyond the free tier (if any) incurs costs.
3.  Go to the [Usage limits section](https://platform.openai.com/account/billing/limits) and set appropriate **hard and soft usage limits** to manage costs proactively and prevent unexpected charges. This is a key proactive step.
4.  Review OpenAI's current pricing for the chosen model (e.g., GPT-4 Turbo/GPT-4o).

## Step 4: Securely Configure API Key for Backend Usage

**Security Precaution:** The OpenAI API key is a powerful secret and **must never** be embedded directly in the browser extension's frontend code (content scripts, UI components) or committed to version control.

1.  **Backend Environment Variable:** The API key will be used by your backend service (e.g., Supabase Edge Function) that handles requests to the OpenAI API.
2.  Add your OpenAI API key to your backend's environment variable configuration:
    *   Create or update the `.env` file in your `/backend` directory (ensure this file is in `.gitignore`):
        ```
        OPENAI_API_KEY=your_copied_openai_api_key
        # Other backend environment variables like SUPABASE_URL, JWT_SECRET etc.
        ```
    *   If deploying to a platform like Supabase Edge Functions, configure `OPENAI_API_KEY` as a secret/environment variable in the Supabase dashboard settings for that function.
3.  **Proactive Plan Alignment (Phase 1.5):** Ensure your backend implements `dotenv` preloading (if running locally via Node.js outside Supabase functions) and has a mechanism to validate that critical environment variables like `OPENAI_API_KEY` are loaded correctly at startup.

## Step 5: Testing Your API Key (from Backend)

Test your API key integration from your backend service, not directly from a client-side script exposed to users.

1.  **Backend Test Function:** Create a simple test function or endpoint in your backend (e.g., a Supabase Edge Function) that uses the `OPENAI_API_KEY` from its environment to make a basic call to the OpenAI API.
    ```javascript
    // Example for a Supabase Edge Function (ensure 'openai' npm package is a dependency)
    // import { OpenAI } from 'openai'; // ES Module style
    // const openai = new OpenAI({ apiKey: Deno.env.get('OPENAI_API_KEY') });

    // async function handleRequest(req) {
    //   try {
    //     const completion = await openai.chat.completions.create({
    //       model: "gpt-4-turbo", // Or your chosen V1 model
    //       messages: [{ role: "user", content: "Hello from TruFare backend test!" }],
    //     });
    //     console.log("OpenAI API test successful from backend:", completion.choices[0].message);
    //     return new Response(JSON.stringify(completion.choices[0].message), { headers: { "Content-Type": "application/json" } });
    //   } catch (error) {
    //     console.error("OpenAI API test failed from backend:", error);
    //     return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
    //   }
    // }
    ```
    *(Note: Adapt this example to your specific backend setup, e.g., Node.js with `openai` npm package)*
2.  Invoke this test function/endpoint to confirm connectivity and authentication with OpenAI.

## Security Best Practices (V1 Proactive Focus)

1.  **Backend-Only Usage:** Reiterate: API key is **only** for backend server-side use. The extension frontend communicates with your backend, which then calls OpenAI.
2.  **Environment Variables:** Sole method for storing the API key for the backend.
3.  **Least Privilege for API Key (If OpenAI supports scoped keys in future):** If OpenAI introduces API keys with restricted permissions (e.g., only for specific models or actions), use those.
4.  **Regular Key Rotation:** Consider rotating your API key periodically (e.g., every 90 days or if a compromise is suspected) and update it in your backend environment configuration.
5.  **Backend Rate Limiting/Throttling:** Your backend API endpoint that calls OpenAI should implement its own rate limiting to prevent abuse from individual extension users flooding the OpenAI API via your service.

## Cost Management (V1 Proactive Focus)

1.  **Strict Usage Limits:** Enforce hard limits in your OpenAI account billing settings.
2.  **Monitor Usage:** Regularly check the [OpenAI usage dashboard](https://platform.openai.com/account/usage).
3.  **Optimize Prompts & Tokens:** Design prompts to be efficient. Be mindful of conversation history length to manage token consumption per API call.
4.  **Consider Caching (Future Optimization):** For very common, non-personalized queries, caching responses on your backend could be a V2+ optimization.

## Troubleshooting

*   **Authentication Errors (401):** Double-check the API key is correctly set in your backend's environment. Ensure the key is active and has not been revoked.
*   **Rate Limit Errors (429):** Your backend may be hitting OpenAI's rate limits. Implement exponential backoff in your backend retry logic. Check your OpenAI account tier for specific limits.
*   **Billing Issues (402):** Ensure your payment method is valid and usage limits haven't been unexpectedly hit.
*   Refer to the official [OpenAI API documentation](https://platform.openai.com/docs) for detailed error codes and solutions.

**(Note on Alternatives for V1):** While the PRD and Tech Stack documents mention Anthropic Claude or Cohere as potential alternatives for evaluation, the V1 plan prioritizes OpenAI GPT-4 Turbo/GPT-4o. If a switch is considered, a similar setup guide for that service would be needed, focusing on backend integration and secure key management. 