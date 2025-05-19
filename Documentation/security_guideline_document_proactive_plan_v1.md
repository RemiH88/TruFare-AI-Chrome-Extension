# TruFare Security Guideline Document (Proactive Plan V1)

This document outlines the security principles and requirements for TruFare Version 1. It is aligned with the "TruFare Extension v1: Proactive & Preventative Implementation Plan" and the "Project Requirements Document (PRD) - Proactive Plan V1," emphasizing a security-first approach from the ground up and incorporating lessons learned to prevent known vulnerabilities.

## 1. Foundational Principle: Security by Design & Proactive Prevention

*   **Embed Security from Inception:** Security is not an afterthought but a core component of every phase: design, development, testing, and deployment. This aligns with the Proactive Implementation Plan's emphasis on early error prevention.
*   **Proactive Threat Modeling:** Continuously evaluate potential threats for all features (fee detection, AI assistant, dashboard, data extraction) and design countermeasures early. Consider threats related to data integrity, user privacy, and service availability.
*   **Lessons Learned Integration:** Explicitly address and design defenses against security weaknesses or near-misses identified in previous development cycles or similar applications.

## 2. Least Privilege & Minimal Exposure

*   **Minimal Extension Permissions (Manifest V3):** Request only the absolute necessary permissions in `manifest.json` (e.g., `activeTab`, `storage`, `identity`, `scripting` for specific hosts). Avoid broad host permissions.
*   **Component-Level Least Privilege:** Ensure background scripts, content scripts, and UI components operate with the minimum privileges required for their specific tasks.
*   **Supabase RLS Policies:** Implement and **rigorously test** Row-Level Security (RLS) policies in Supabase from the outset to ensure users can only access their own data. Document when and why `supabaseAdmin` client is used in the backend.
*   **Regular Permission Audits:** Periodically review all permissions (extension manifest, Supabase RLS, API key scopes) to ensure they remain minimal.

## 3. Defense in Depth

*   **Multi-Layered Security:** Implement multiple security controls (e.g., input validation, RLS, HTTPS, secure message passing) so if one fails, others can still protect the system.
*   **Fail-Safe Defaults & Robust Error Handling:** Design components to fail securely. Prevent detailed error messages from leaking sensitive information to the client. Implement consistent error handling middleware in the backend (as per Proactive Plan).

## 4. Input Validation, Output Encoding & Data Integrity

*   **Treat All External Data as Untrusted:** Rigorously validate and sanitize all inputs:
    *   User queries to the AI assistant.
    *   Data extracted from ticketing platforms (HTML content, URLs, prices, fees).
    *   API responses from third-party services (including the AI model).
    *   Parameters in API calls between extension components and the backend.
*   **Backend Validation:** The backend must re-validate all data received from the extension before processing or storing it, even if the extension performed initial validation.
*   **Context-Aware Output Encoding:** Ensure data displayed in the extension UI (chat, dashboard) is correctly encoded to prevent XSS. This is critical for data originating from external sites.
*   **Clear Data Contracts:** Define and enforce data structures for API payloads and inter-component messages (as per Proactive Plan) to help identify malformed or unexpected data.

## 5. Robust Authentication and Session Management (via Supabase & Google OAuth)

*   **Secure OAuth 2.0 Flow:** Leverage Supabase's Google Sign-In integration. Ensure correct configuration of Redirect URIs in Google Cloud Console and Supabase (Proactive Plan emphasis).
*   **Secure Token Handling:** Auth tokens (JWTs from Supabase) must be transmitted securely (HTTPS) and stored appropriately by the extension (e.g., `chrome.storage.local` with appropriate care, or in memory for background script). Avoid storing them in `localStorage` accessible by content scripts.
*   **Auth State Synchronization:** Implement the robust auth state synchronization mechanism (background script as owner, UI components listen/fetch) outlined in the Proactive Implementation Plan to prevent inconsistencies and related security issues.

## 6. API & Backend Service Security

*   **HTTPS Everywhere:** Enforce TLS 1.2+ for all communications: extension to backend, backend to Supabase, backend to AI services.
*   **API Input Validation:** Backend API endpoints must rigorously validate all incoming parameters (type, format, range).
*   **Rate Limiting & Throttling:** Implement on backend APIs to protect against brute-force and DoS attacks.
*   **Secure CORS Policies:** Configure CORS on the backend to allow requests only from the extension's origin and any other specifically trusted origins.
*   **Environment Variable Security:** Store secrets (API keys, JWT secret, database connection strings) in environment variables. Implement `dotenv` preloading and validate their loading (Proactive Plan emphasis). Ensure `.env` files are in `.gitignore`.

## 7. Data Protection & Privacy (GDPR/CCPA Aware)

*   **Data Minimization:** Collect and store only the minimum user data necessary for V1 functionality (e.g., user ID, tracked events with `basePrice`, `totalPrice`, `feeCategory`, AI conversation history if essential and consented).
*   **Encryption:**
    *   **In Transit:** HTTPS for all data exchange.
    *   **At Rest:** Leverage Supabase's at-rest encryption. If storing any particularly sensitive data outside Supabase, use strong encryption algorithms.
*   **Supabase RLS:** Primary mechanism for ensuring users can only access their own data.
*   **No Sensitive Data in Logs:** Ensure logs do not contain PII, full API keys, or session tokens.

## 8. Browser Extension Specific Security (Manifest V3)

*   **Content Script Isolation & Prudence:**
    *   Content scripts should have minimal DOM manipulation capabilities.
    *   Avoid injecting large amounts of external HTML/JS directly into pages.
    *   Be cautious with `innerHTML` and prefer safer methods like `textContent` or `createElement` when interacting with page DOM from content scripts.
*   **Secure Message Passing:**
    *   Validate the origin and structure of all messages between extension components (`contentScript`, `background.js`, UI popups/sidebars).
    *   Use `chrome.runtime.sendMessage` and `chrome.tabs.sendMessage` with specific recipient IDs where possible.
    *   Clearly define message contracts (as per Proactive Plan).
*   **Secure Extension Storage (`chrome.storage`):**
    *   Use `chrome.storage.local` or `chrome.storage.sync` appropriately. Be aware that `chrome.storage.sync` data is synced by Google and might be subject to their policies.
    *   Do not store unencrypted sensitive secrets (like third-party API keys directly usable by the client) in extension storage. Backend should manage these.
*   **Content Security Policy (CSP) for Extension Pages:** Implement a strict CSP for any HTML pages bundled with the extension (e.g., dashboard, popup) to mitigate XSS.

## 9. Dependency Management & Secure Development Lifecycle

*   **Vet Third-Party Dependencies:** Scrutinize all frontend and backend dependencies. Use tools like `npm audit` or Snyk to identify known vulnerabilities.
*   **Lockfiles:** Always use lockfiles (`package-lock.json` or `yarn.lock`) for deterministic and secure builds.
*   **Regular Updates:** Keep all dependencies, Node.js, Python, and OS versions patched.
*   **Code Reviews:** Conduct security-focused code reviews, especially for authentication, authorization, data handling, and input validation logic.
*   **Early & Incremental Testing (Security Focus):** Include security test cases in unit and integration tests (e.g., for RLS policies, input validation, auth logic) as per the Proactive Implementation Plan.

## 10. Specific Considerations for TruFare V1 (Proactive)

*   **Data Extraction Robustness & Security:**
    *   Extraction strategies must be resilient to benign and malicious changes in website HTML. Sanitize all extracted data before use or storage.
    *   Handle errors gracefully if extraction fails or returns unexpected data.
*   **AI Component Security:**
    *   Sanitize user input before sending it to the AI model to prevent prompt injection attacks that could reveal system prompts or cause unintended AI behavior.
    *   Validate and sanitize responses from the AI model before displaying them or using them in further processing.
    *   Be mindful of data passed to the AI; avoid sending unnecessary PII.
*   **Bundling/Module Loading Security:** While the Proactive Plan focuses on preventing `TypeError` from bundling, ensure the bundling process itself doesn't introduce vulnerabilities (e.g., by bundling compromised development dependencies into production code).

## 11. Secure Logging and Monitoring

*   **Sanitized & Purposeful Logging:** Log events necessary for debugging and security monitoring, but strip or mask PII and secrets.
*   **Security Event Logging:** Log critical security-relevant events (e.g., failed login attempts, RLS violations (if detectable), significant errors in security components).

## 12. Incident Response (Basic Plan for V1)

*   **Outline Key Steps:** Detection, containment, initial analysis, communication (if necessary), eradication, recovery, and lessons learned.
*   **Key Contacts:** Identify who is responsible for security incidents.

## 13. Regular Security Reviews & Audits

*   **Internal Reviews:** Conduct periodic internal reviews of the codebase, configurations (Supabase, Google Cloud), and adherence to these guidelines.
*   **Future External Audits:** Plan for external security audits or penetration testing as the product matures and handles more users/data.

## Conclusion

This Security Guideline Document for TruFare V1, aligned with our proactive development approach, establishes a strong foundation for building a trustworthy and secure browser extension. Adherence to these guidelines is crucial for protecting our users and their data. These guidelines will be revisited and updated as the product evolves and the threat landscape changes. 