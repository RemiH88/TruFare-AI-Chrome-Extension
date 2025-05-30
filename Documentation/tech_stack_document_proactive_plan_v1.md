# TruFare Tech Stack Document (Proactive Plan V1)

This document outlines the technology choices for TruFare Version 1, a browser extension designed to help event-goers understand ticket costs and save money. It aligns with the "TruFare Extension v1: Proactive & Preventative Implementation Plan" and the "Project Requirements Document (PRD) - Proactive Plan V1," emphasizing choices that promote stability, security, and a streamlined development process based on lessons learned.

## Guiding Principles for V1 Tech Choices (Proactive Approach)

*   **Stability & Reliability:** Prioritize technologies and patterns that have proven robust and help prevent common errors (e.g., bundling issues, state inconsistencies).
*   **Security by Default:** Choose tools and configurations that support secure development practices from the outset.
*   **Developer Efficiency & Maintainability:** Opt for a stack that is well-documented, supported, and allows for efficient, maintainable code.
*   **Performance:** Ensure the extension remains lightweight and responsive.

## Frontend Technologies

Focus on a reliable and maintainable frontend, with proactive measures for bundling and inter-component communication.

*   **Core Language: JavaScript/TypeScript**
    *   **TypeScript:** Strongly preferred for its static typing, which helps catch errors early and improves code maintainability. Aligns with proactive error prevention.
    *   **ES Modules:** Strict adherence to `import/export` syntax for all JavaScript/TypeScript code to ensure consistency and compatibility with modern bundling.
*   **Browser Extension Standard: Manifest V3**
    *   Ensures compatibility with Chrome, Edge, Firefox. Safari support will be a best-effort for V1, acknowledging potential Mv3 variations.
*   **Bundling: Webpack (or similar mature bundler)**
    *   **Proactive Measure:** Critical for managing dependencies and creating optimized builds for different extension components (content scripts, background, UI). Configuration must be meticulously tested early to prevent issues like `TypeError: i is not a constructor` (as highlighted in the Proactive Implementation Plan).
    *   A well-configured bundler is key to the **Shared Module Strategy** (Phase 2.2 of Proactive Plan).
*   **UI Components & Styling:**
    *   **Approach:** For V1, prioritize a lean approach. Vanilla JavaScript/TypeScript for component logic is preferred to minimize dependencies unless a lightweight, highly stable library is essential for a specific complex UI part.
    *   **Styling:** CSS (potentially with a preprocessor like SASS/SCSS if complex styling becomes necessary, but start simple). Adherence to the defined branding:
        *   **Typography**: Red Hat Display, Paytone One.
        *   **Color Palette**: #FAE355, #9C39FF, #FF6F66, #1B1620, #FFFFFF.
        *   **Design**: Rounded UI, subtle shadows, clean, modern layout.
*   **Frontend Development Aids:**
    *   **Cursor:** For AI-assisted coding and suggestions.
    *   **V0 by Vercel (or similar UI generation tools):** For **component ideation and scaffolding** to accelerate UI development for extension elements (chat, dashboard). Its role is as a design/prototyping aid, not for direct production code without review and adaptation.
    *   **Linters/Formatters (ESLint, Prettier):** Enforce code quality and consistency from the start.

## Backend Technologies

Leverage Supabase for its integrated services, focusing on secure and correct configuration.

*   **Primary Backend Platform: Supabase**
    *   **Database:** PostgreSQL for structured relational data (user profiles, tracked events with `basePrice`, `totalPrice`, `feeCategory` etc.).
        *   **Proactive Measure:** Define and test database schema thoroughly early. Implement and rigorously test Row-Level Security (RLS) policies from the outset (Phase 1.4 & 4.4 of Proactive Plan).
    *   **Authentication:** Google Sign-In via Supabase OAuth 2.0 provider.
        *   **Proactive Measure:** Ensure correct Redirect URI configuration in Google Cloud and Supabase from the start (Phase 3.1 of Proactive Plan).
    *   **Real-time Capabilities:** For features like instant dashboard updates (if pursued beyond basic fetch for V1) or potential future notification enhancements.
    *   **Serverless Functions (Supabase Edge Functions):** For backend API endpoints (`/api/events`, `/api/dashboard/summary`, `/api/ai/chat`).
*   **Environment Configuration:**
    *   `dotenv` for managing environment variables locally for backend development.
    *   **Proactive Measure:** Implement `dotenv` preloading and validate critical environment variable loading (e.g., `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `JWT_SECRET`, `ANTHROPIC_API_KEY`) at application startup (Phase 1.5 of Proactive Plan).

## Extension-Specific Technologies & APIs

*   **Browser Storage: `chrome.storage.local`**
    *   Primarily for storing extension-specific settings and the `trufareAuthStatus` object (as per Phase 3.4 of Proactive Plan). Background script to be the primary owner of auth status.
    *   Avoid using browser `localStorage` for sensitive or persistent data due to its accessibility limitations and synchronous nature.
*   **Messaging: `chrome.runtime.sendMessage`, `chrome.tabs.sendMessage`**
    *   For communication between extension components (content scripts, background script, UI elements).
    *   **Proactive Measure:** Define clear, versioned message contracts early (Phase 2.3 of Proactive Plan).
*   **Notifications: Native Browser Notifications API (`chrome.notifications`)**
    *   For in-browser alerts.
*   **Identity: `chrome.identity`**
    *   For initiating the Google OAuth flow if a more direct extension-driven flow is chosen, or as a fallback/helper for Supabase auth.

## Third-Party Services & Integrations

*   **Conversational AI Model:**
    *   **Primary Choice for V1:** Anthropic Claude Sonnet 3.5 (selected for superior data analysis, financial reasoning, and cost-effectiveness).
    *   Alternatives (e.g., OpenAI GPT-4 Turbo, Cohere) for evaluation if primary choice encounters issues.
    *   Interaction via backend API to protect API keys and manage context.
*   **Google Cloud Platform (for OAuth Setup):**
    *   For creating OAuth 2.0 Client ID and managing consent screen for Google Sign-In.

## Development Tools & Practices (Proactive Alignment)

*   **Version Control: Git** (with a platform like GitHub/GitLab).
*   **IDE: Cursor** (as primary, with its AI features).
*   **Node.js & npm/yarn:** For managing dependencies and running scripts.
    *   **Proactive Measure:** Specify and pre-validate Node.js version (e.g., v20.2.1 from Proactive Plan).
*   **Python (Optional):** If any backend scripts or data processing tasks are better suited for Python (Proactive Plan mentions v3.11.4 as an example).
*   **CI/CD (Continuous Integration/Continuous Deployment):**
    *   Automated builds, linting, and testing (unit, integration) on each commit/PR.
    *   Automated deployment to staging/production environments for backend; packaging and submission process for extension updates.
*   **Testing Frameworks:**
    *   Frontend (JavaScript/TypeScript): Jest, Testing Library (for UI components if any become complex enough).
    *   Backend (Node.js/Supabase Functions): Jest or Mocha/Chai.
    *   **Proactive Measure:** Emphasize early and incremental testing of isolated units, shared modules, API endpoints, and RLS policies (Core Principle of Proactive Plan).

## Security & Performance Considerations (Integrated from Proactive Plan)

*   **Security:**
    *   Adherence to `Documentation/security_guideline_document_proactive_plan_v1.md`.
    *   HTTPS for all external communication.
    *   Secure management of API keys and secrets (backend only, via environment variables).
    *   Input validation on both client-side and backend.
    *   Robust RLS on Supabase.
*   **Performance:**
    *   Lightweight extension design, optimized bundling.
    *   Efficient data fetching and state management to ensure UI responsiveness.
    *   Minimal impact on web page performance by content scripts.

## Conclusion

This V1 tech stack for TruFare is chosen to build a secure, reliable, and performant browser extension, guided by the proactive principles and lessons learned outlined in our V1 planning documents. The emphasis is on stable, well-understood technologies and practices that facilitate a smoother development cycle and a higher quality end product. 