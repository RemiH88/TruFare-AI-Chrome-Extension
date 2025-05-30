# TruFare Project Requirements Document (PRD) - Proactive Plan V1

This document outlines the necessary details for building TruFare Version 1, a browser extension designed for everyday event-goers to uncover the true cost of event tickets. This PRD is aligned with the "TruFare Extension v1: Proactive & Preventative Implementation Plan," emphasizing robust design, early error prevention, and lessons learned from previous development cycles.

TruFare helps users save money by detecting hidden fees (categorized as Low, Medium, or High), tracking price drops, and offering real-time price comparisons—all through an integrated conversational AI assistant. The goal is to make ticket buying more transparent and affordable, reducing frustration from deceptive pricing on platforms like SeatGeek, Ticketmaster, and StubHub. The project's overall objective is to provide accurate, timely insights that empower users to make better purchasing decisions and track their savings.

**Core Principles for V1 (from Proactive Implementation Plan):**
*   **Prevent Known Errors:** Design to explicitly address common past issues (bundling errors, context invalidation, inconsistent state, API misconfigurations).
*   **Early & Incremental Testing:** Mandate testing of small, isolated units.
*   **Clear Data Contracts:** Define and validate data structures for messages and API payloads early.
*   **Robust Configuration:** Emphasize correct and validated setup for environment variables and external services.
*   **Modular & Decoupled Design:** Reinforce this to isolate potential problems.

## In-Scope vs. Out-of-Scope (V1 Focus)

**In-Scope:**

*   **Conversational AI Assistant:**
    *   A floating button (TruFare logo) on supported sites, expanding into a chat pop-up.
    *   Context-aware greetings and natural language responses.
    *   Reliable message flow and UI updates to prevent "stuck" states.
*   **Hidden Fee Detection & Categorization:**
    *   Tailored parsing for high-priority ticketing platforms (SeatGeek, Livenation, Ticketmaster, StubHub, Vivid Seats).
    *   Extraction of base price, total price, and individual fee components.
    *   Calculation of fee percentage relative to base price.
    *   Categorization of fees:
        *   **Low:** Fee percentage < 15%
        *   **Medium:** Fee percentage 15% - 25%
        *   **High:** Fee percentage > 25%
    *   Fallback heuristic parser for general fee detection (accuracy may vary on non-priority platforms).
*   **Cross-Platform Price Comparison:**
    *   Real-time aggregation and comparison of ticket prices (inclusive of all fees and their categories) across multiple vendors (focus on high-priority platforms).
*   **Real-Time Alerts & Price Tracking:**
    *   In-browser notifications (Native Browser APIs) for price drops or fee changes.
    *   Configurable alert preferences.
*   **Savings Dashboard:**
    *   Displays total money saved, savings per event, and fee category breakdowns.
    *   Visualizations (graphs, charts) showing savings over time and by fee category/platform.
    *   Emphasis on validated data flow from backend to UI.
*   **User Authentication:**
    *   Google Sign-In integration via Supabase.
    *   Robust auth state synchronization across the extension to prevent context invalidation.
*   **Multi-Browser Support (Manifest V3):**
    *   Compatibility with Google Chrome, Microsoft Edge, Mozilla Firefox. Safari support as a stretch goal, acknowledging potential Manifest V3 differences.

**Out-of-Scope for V1:**

*   Landing Page (considered existing and separate).
*   Full internationalization or multi-language support (English, North American regional settings).
*   Email and mobile push notifications.
*   Extensive UI customization beyond initial branding.
*   Advanced features beyond the core V1 scope defined above.

## User Flow (V1 Focus)

1.  **Installation & Onboarding:** User installs the extension from the respective browser store.
2.  **Navigation & Activation:** User navigates to a supported ticketing site (e.g., SeatGeek). The TruFare floating button appears.
3.  **Authentication:** On first click, user is prompted for Google Sign-In. Auth state is securely managed and synchronized.
4.  **Interaction:**
    *   The floating button expands into a chat UI.
    *   The system automatically attempts to extract base price, total price, and calculate fee percentage and category.
    *   User can ask the AI assistant for fee breakdowns, price comparisons, or to track the event.
    *   Fee categories (Low, Medium, High) are displayed.
5.  **Notifications:** User receives in-browser alerts for tracked events if prices drop or fee structures change significantly.
6.  **Dashboard Review:** User accesses the dashboard to see aggregated savings, event history with fee details (including categories), and visualizations.

## Core Features (V1 - Proactive Emphasis)

*   **Conversational AI Assistant:**
    *   Floating button, chat pop-up.
    *   Context-aware interactions. NLP for queries (e.g., "What's the fee category for these tickets?").
    *   **Proactive:** Implement reliable state management and message passing to avoid UI freezes. Test with mock AI responses first.
*   **Hidden Fee Detection & Categorization:**
    *   Custom parsing for priority platforms; fallback heuristic.
    *   Extracts `basePrice`, `totalPrice`, individual fees.
    *   Calculates `feePercentage = (totalPrice - basePrice) / basePrice * 100`.
    *   Assigns `feeCategory` (Low: <15%, Medium: 15-25%, High: >25%).
    *   **Proactive:** `EventModel.js` to be robustly designed and tested with the bundling strategy early. Unit test extraction logic.
*   **Cross-Platform Price Comparison:**
    *   Real-time aggregation, side-by-side comparison including fee categories.
*   **Real-Time Alerts & Price Tracking:**
    *   Native Notifications API. Configurable preferences.
*   **Savings Dashboard:**
    *   Visual display of savings, event details with `basePrice`, `totalPrice`, `feePercentage`, `feeCategory`.
    *   Graphs/charts illustrating savings and fee distributions.
    *   **Proactive:** Validate data flow from Supabase -> Backend API -> `dashboard.js` -> UI thoroughly. Handle empty/error states gracefully.
*   **User Authentication & Data Privacy:**
    *   Google Sign-In via Supabase (OAuth 2.0).
    *   Secure token management (`chrome.storage.local` for auth status, background script as owner).
    *   **Proactive:** Rigorously test auth state consistency across extension components and lifecycles.

## Tech Stack & Tools (V1 - Proactive Alignment)

*   **Frontend:**
    *   JavaScript/TypeScript (ES Modules enforced).
    *   Browser Extension Manifest V3.
    *   Minimalist UI approach (Vanilla JS or lightweight libraries if essential), focusing on reliability.
    *   **Proactive:** Establish and test a shared module bundling strategy (e.g., Webpack) *before* building complex components to avoid `TypeError: i is not a constructor` and similar issues.
*   **Backend & Storage:**
    *   Supabase (PostgreSQL, Auth, Realtime).
        *   **Proactive:** Define and test RLS policies thoroughly. Pre-validate database schema.
    *   `localStorage` for non-critical UI state; Supabase for persistent user data.
*   **NLP/AI Components:**
    *   Anthropic Claude Sonnet 3.5 (selected for superior data analysis, financial reasoning, and cost-effectiveness).
    *   **Proactive:** Test backend AI endpoint in isolation before UI integration.
*   **Notifications:** Native browser Notifications API.
*   **Authentication:** Google Sign-In (OAuth 2.0) via Supabase.
    *   **Proactive:** Ensure correct Redirect URIs in Google Console & Supabase from the start.
*   **Design & Branding:** Adhere to Red Hat Display, Paytone One fonts, and specified color palette.
*   **Development Tools:**
    *   Cursor, V0 (for component ideas), LLMs for support.
    *   **Proactive:** Implement `dotenv` preloading and validate environment variable loading early.

## Non-Functional Requirements (V1 - Proactive Emphasis)

*   **Performance:**
    *   Lightweight extension, fast load. Chat responses < 1s. Minimal page impact.
    *   **Proactive:** Profile and optimize critical paths, especially data extraction and rendering.
*   **Security & Data Privacy:**
    *   Secure OAuth 2.0, encrypted data (HTTPS, Supabase at-rest encryption). GDPR/CCPA principles. Minimal data.
    *   **Proactive:** Backend input validation. Review RLS policies for data access.
*   **Usability:**
    *   Clean, non-intrusive UI. Responsive chat. Clear dashboard.
    *   **Proactive:** Simplify DOM updates in UI components to prevent errors.
*   **Scalability & Compatibility:**
    *   Chrome, Edge, Firefox (Manifest V3). Safari (best effort for V1).
    *   **Proactive:** Test shared module strategy and core message passing on all target browsers early.
*   **Reliability & Error Handling:**
    *   **Proactive:** Implement consistent error handling middleware for backend APIs. Graceful error display in UI. Logging for key operations. Checks for `chrome.runtime.lastError`.

## Constraints & Assumptions (V1)

*   **Platform-Specific Parsing:** Initial focus on priority platforms; assumes relatively stable HTML.
*   **AI Model Dependency:** Relies on chosen AI model's availability and performance.
*   **User Authentication:** Google Sign-In is the sole method for V1.
*   **MVP Focus:** English, North American users. USD/CAD.

## Known Issues & Potential Pitfalls (V1 - With Proactive Mitigations)

*   **API Rate Limits / Data Scraping Changes:**
    *   **Mitigation (Proactive Plan):** Modular extraction strategies. Monitor platform changes. Robust error handling in UI if data is partial/unavailable. Consider official APIs if feasible in future iterations.
*   **Browser Extension Limitations (Manifest V3):**
    *   **Mitigation (Proactive Plan):** Early cross-browser testing of core mechanics (module loading, messaging). Define minimal viable Safari features if full parity is challenging.
*   **Real-Time Data Syncing & State Management:**
    *   **Mitigation (Proactive Plan):** Background script as primary owner of shared state (e.g., auth status in `chrome.storage.local`). UI components listen or fetch. Minimize complex cross-context real-time messaging for state checks.
*   **Bundling/Module Errors (`TypeError: i is not a constructor`):**
    *   **Mitigation (Proactive Plan):** Design, implement, and rigorously test the shared JavaScript module strategy (Webpack + ES Modules) with a Proof-of-Concept *before* extensive component development.
*   **AI Integration & UI Updates ("AI: Thinking..." stuck):**
    *   **Mitigation (Proactive Plan):** Test frontend-backend AI message flow with MOCK responses first. Simplify DOM updates for AI responses. Chat UI manages its own "loading" state.
*   **"Extension Context Invalidated" Errors:**
    *   **Mitigation (Proactive Plan):** Robust auth state sync using `chrome.storage.local`. Minimize cross-context dependencies. Graceful error handling (`chrome.runtime.lastError`). Awareness of component lifecycles.

This PRD, aligned with the Proactive Implementation Plan, serves as the blueprint for TruFare V1. It emphasizes preventative measures and lessons learned to guide a more streamlined and robust development process. 