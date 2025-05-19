# Google OAuth Setup Guide (Proactive Plan V1)

This guide walks you through setting up Google OAuth 2.0 credentials for the TruFare browser extension (Version 1). This setup is critical for enabling Google Sign-In functionality via Supabase and is aligned with the Proactive Implementation Plan.

**Key Considerations for V1 (Proactive Approach):**
*   Ensure Redirect URIs and JavaScript Origins are correctly configured for both Supabase and the Chrome Extension context from the start.
*   Securely manage client secrets; they are for backend configuration only (within Supabase Auth provider settings).

## Step 1: Access Google Cloud Console

1.  Go to the [Google Cloud Console](https://console.cloud.google.com/).
2.  Sign in with your Google account.

## Step 2: Create or Select a Google Cloud Project

1.  If you have an existing project for TruFare, select it. Otherwise, create a new one:
    *   Click on the project selector (top of the page) → "New Project".
    *   Project Name: `TruFare` (or similar).
    *   Select an organization (if applicable) or leave as "No organization".
    *   Click "Create".
2.  Ensure the correct project is selected before proceeding.

## Step 3: Configure the OAuth Consent Screen

This screen is what users will see when asked to authorize the extension.

1.  In the Google Cloud Console, navigate to "APIs & Services" → "OAuth consent screen" (from the left navigation menu).
2.  **User Type:**
    *   Choose "External" unless your organization uses Google Workspace and the extension is internal.
    *   Click "Create".
3.  **App Information:**
    *   App name: `TruFare`
    *   User support email: Your designated support email address.
    *   App logo: (Optional but recommended for better user experience)
4.  **Developer Contact Information:**
    *   Email addresses: Your developer contact email.
5.  Click "Save and Continue".
6.  **Scopes:**
    *   Click "Add or Remove Scopes".
    *   Add the following essential scopes for user profile information:
        *   `.../auth/userinfo.email` (View users' email address)
        *   `.../auth/userinfo.profile` (View users' basic profile info)
        *   `openid` (Authenticate using OpenID Connect)
    *   Review the selected scopes and click "Update".
    *   Click "Save and Continue".
7.  **Test Users (During Development/Testing Phase):**
    *   If your app is in "Testing" publishing status, you **must** add Google accounts of test users here. Otherwise, they won't be able to sign in.
    *   Click "Add Users" and enter the email addresses.
    *   Click "Save and Continue".
8.  **Summary:** Review your app registration summary and click "Back to Dashboard".
    *   **Proactive Step:** You might need to submit your app for verification by Google later if it remains in "External" mode and goes beyond a certain number of users, or if you use sensitive scopes (though the ones selected are standard).

## Step 4: Create OAuth 2.0 Client ID Credentials

These are the actual credentials your application (Supabase backend and Chrome Extension) will use.

1.  Navigate to "APIs & Services" → "Credentials".
2.  Click "+ Create Credentials" → "OAuth client ID".
3.  **Application Type:** Select "Web application".
4.  **Name:** A descriptive name, e.g., "TruFare Extension V1 Client".
5.  **Authorized JavaScript Origins:**
    *   These are URIs from which your application can initiate OAuth requests.
    *   Add your Supabase project URL: `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co` (Replace `<YOUR_SUPABASE_PROJECT_REF>` with your actual Supabase project reference).
    *   For local development of any web-based dashboards or test pages (if applicable, not strictly for the extension itself if all auth goes via Supabase): `http://localhost:PORT` (e.g., `http://localhost:3000` if you run a local server for testing parts of the flow).
6.  **Authorized Redirect URIs:**
    *   These are the endpoints where Google will redirect users after they authorize your application.
    *   **Primary Supabase Redirect URI:** `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback` (This is critical for Supabase to handle the OAuth callback).
    *   For local development testing (if you have a local server handling callbacks, less common with Supabase-centric flow): `http://localhost:PORT/auth/google/callback`.
7.  Click "Create".

## Step 5: Obtain Your Client ID and Client Secret

1.  Upon creation, a dialog will appear showing your **Client ID** and **Client Secret**.
2.  **Copy these values immediately and store them securely.**
3.  **Usage:**
    *   **Client ID:** This can be used in your extension's manifest file (if using `chrome.identity` with manifest v2/v3 `oauth2` section) and will be configured in your Supabase Google Auth Provider settings.
    *   **Client Secret:** ⚠️ **CRITICAL SECURITY NOTE:** The Client Secret is highly sensitive. **NEVER embed it in your frontend/extension code.** It must **only** be used on the backend. You will configure this Client Secret within your Supabase project's Google Authentication Provider settings.

## Step 6: Configure Google as an Auth Provider in Supabase

1.  Go to your Supabase project dashboard.
2.  Navigate to "Authentication" → "Providers".
3.  Find "Google" in the list and enable it.
4.  You will be prompted to enter the **Client ID** and **Client Secret** obtained in Step 5.
5.  You may also need to re-confirm or add the **Redirect URI** here (`https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`). Supabase often prefills this.
6.  Save the configuration.

## Step 7: Update Extension Configuration (If Applicable)

*   **Manifest `oauth2` section (for `chrome.identity` direct use - less common if Supabase handles everything post-initial trigger):**
    If your extension directly uses `chrome.identity.getAuthToken` or `launchWebAuthFlow` with the `oauth2` manifest key for Google, ensure the `client_id` in your `manifest.json` matches the one obtained.
    ```json
    // manifest.json snippet (illustrative)
    "oauth2": {
      "client_id": "YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com",
      "scopes": [
        "openid",
        "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/userinfo.profile"
      ]
    },
    ```
*   **Supabase Client Initialization:** Your frontend code using the Supabase client library will not directly use the Client Secret. The library handles the OAuth flow redirecting to Supabase, which then uses its configured Client ID/Secret to talk to Google.

## Step 8: Enable Necessary APIs (if not already enabled)

Ensure the "Identity Toolkit API" and "Google People API" (if you need to fetch additional profile info beyond basic OIDC claims) are enabled in your Google Cloud Project. Supabase typically relies on standard OpenID Connect (OIDC) scopes (`openid`, `email`, `profile`) which usually don't require manual enabling of the People API for basic info, but it's good to be aware of.

1.  In Google Cloud Console, go to "APIs & Services" → "Library".
2.  Search for and enable these APIs if needed.

## Security Best Practices Review

*   **Client Secret Confidentiality:** Reiterate: The Client Secret is for backend use only (configured in Supabase). Never expose it in the frontend.
*   **Restricted Scopes:** Only request the scopes absolutely necessary for your extension's functionality (`openid`, `email`, `profile` are standard for authentication).
*   **Redirect URI Whitelisting:** Ensure your Redirect URIs are precise and limited to only necessary endpoints.
*   **Regular Audits:** Periodically review your Google Cloud project's OAuth consent screen configuration and authorized clients.

## Troubleshooting Tips

*   **`redirect_uri_mismatch`:** This is the most common error. Double and triple-check that the redirect URIs in your Google Cloud Console credentials **exactly** match what Supabase is configured to use (i.e., `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`).
*   **`invalid_client`:** Verify your Client ID is correct and the Client Secret configured in Supabase is accurate.
*   **Extension Context Errors:** If using `chrome.identity.launchWebAuthFlow`, ensure your manifest permissions (`identity`) are correct.
*   Refer to Google's [OAuth 2.0 documentation](https://developers.google.com/identity/protocols/oauth2) and Supabase's [Google Auth documentation](https://supabase.com/docs/guides/auth/social-login/google) for detailed guidance.

This guide provides a comprehensive approach to setting up Google OAuth for TruFare V1, emphasizing proactive configuration to avoid common pitfalls. Remember to replace placeholders like `<YOUR_SUPABASE_PROJECT_REF>` with your actual project details. 