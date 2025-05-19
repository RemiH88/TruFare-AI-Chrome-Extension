# TruFare Frontend Guidelines (Proactive Plan V1)

This document outlines the frontend development guidelines for the TruFare browser extension Version 1. It is aligned with the "TruFare Extension v1: Proactive & Preventative Implementation Plan" and incorporates lessons learned to ensure a robust, maintainable, and error-resilient frontend.

**Core Principles for V1 Frontend Development:**
*   **Prevent Known Errors:** Proactively address past issues related to module bundling, inter-component communication, state management, and DOM updates.
*   **Component-Based Architecture:** Develop UI elements as modular, reusable, and testable components.
*   **Clear State Management:** Implement a predictable and straightforward approach to managing and synchronizing application state across different parts of the extension.
*   **Consistent ES Module Usage:** Strictly adhere to ES Module (`import/export`) patterns for all JavaScript/TypeScript code.
*   **Early & Incremental Testing:** Test components and communication pathways in isolation before full integration.
*   **User-Centric Design:** Follow established design preferences for a clean, modern, and trustworthy user experience.

## 1. Core Technologies & Standards

*   **JavaScript/TypeScript:** Utilize TypeScript for its static typing benefits to catch errors early and improve code maintainability. JavaScript can be used where appropriate, but consistency is key.
    *   **Proactive Measure:** Enforce strict TypeScript configurations (`tsconfig.json`) to leverage its full potential for error prevention.
*   **Manifest V3:** Adhere strictly to the Manifest V3 standard for Chrome Extensions to ensure compatibility, security, and performance.
*   **HTML & CSS:** Use semantic HTML for structure and modern CSS (potentially with a preprocessor like SASS/SCSS if complex styling is needed, though keep it simple for V1) for styling.

## 2. Code Structure & Modularity

*   **Directory Structure:** Maintain a clear and logical directory structure within the `/extension` folder, for example:
    *   `/extension/components`: For reusable UI components (e.g., Floating Button, Chat Interface elements).
    *   `/extension/scripts`: For core scripts like `contentScript.js`, `background.js`.
    *   `/extension/modules`: For shared utility functions or specific feature modules (e.g., `notifications.js`, `priceComparison.js` shells).
    *   `/extension/models`: For data model definitions like `EventModel.js`.
    *   `/extension/dashboard`: For dashboard-specific HTML, CSS, and JS.
    *   `/extension/assets`: For images, fonts, etc.
*   **Component-Based Design:**
    *   Break down UI elements into small, manageable components with well-defined responsibilities.
    *   Each component should ideally manage its own internal state and interact with other parts of the extension via clearly defined props or messaging.

## 3. Bundling & Shared Modules (Critical Focus)

*   **Webpack (or chosen bundler):** Configure the bundler meticulously.
*   **Proactive Measure for `TypeError: i is not a constructor` & Similar Issues (Ref: Proactive Plan Phase 2.2):**
    *   **Shared Module Strategy:** Before extensive development, design, implement, and **rigorously test** a strategy for how shared JavaScript/TypeScript modules (e.g., `EventModel.js`, utility functions) are bundled and made accessible across different extension contexts (content scripts, background script, dashboard scripts, popup/chat UI scripts).
    *   **Proof-of-Concept (PoC):** Create a minimal PoC with a simple shared module and verify its error-free import and usage in all relevant contexts. This validates the bundling strategy early.
    *   **ES Module Consistency:** Strictly use ES Module (`import/export`) syntax. Avoid mixing with CommonJS (`require/module.exports`) unless explicitly handled by the bundler for specific libraries.
    *   **Tree Shaking:** Configure the bundler for effective tree shaking to keep bundle sizes minimal.

## 4. Inter-Component Communication & State Management

*   **Messaging (chrome.runtime API):**
    *   Use `chrome.runtime.sendMessage` and `chrome.runtime.onMessage` for communication between content scripts, background script, and other extension pages (dashboard, popups).
    *   **Proactive Measure (Ref: Proactive Plan Phase 2.3):** Define clear, simple, and versioned **message contracts** (message types, payload structures). Document these to ensure consistency and reduce integration errors.
*   **Authentication State (`trufareAuthStatus`):
    *   **Proactive Measure (Ref: Proactive Plan Phase 3.4):**
        *   The background script should be the primary authority for updating `trufareAuthStatus` in `chrome.storage.local`.
        *   UI components (dashboard, chat UI, content script elements needing auth state) should listen to `chrome.storage.onChanged` for this specific key or fetch the state from `chrome.storage.local` upon initialization.
        *   Minimize direct, complex real-time messaging for every auth state check to avoid issues with invalidated contexts. Components should rely on their locally cached/retrieved state for rendering decisions.
*   **General State Management (V1):**
    *   For V1, keep state management simple. Utilize `chrome.storage.local` for persistent extension-wide state.
    *   Component-specific state can be managed internally within the components themselves.
    *   If state complexity grows significantly, a lightweight state management library (compatible with extensions) could be considered post-V1, but avoid premature optimization.
*   **Proactive Measure for "Context Invalidated" Errors:**
    *   Always check for `chrome.runtime.lastError` after making asynchronous `chrome` API calls, especially those involving messaging or storage, to gracefully handle errors when an extension context (like a popup) might have closed.
    *   Be mindful of the lifecycle of different extension components (background script, content scripts, popups, dashboard page).

## 5. UI Development & User Experience

*   **Floating Button & Chat Interface:**
    *   The floating button should be unobtrusive and clearly branded.
    *   The chat interface should expand smoothly from the button.
    *   **Proactive Measure for Chat UI Updates (Ref: Proactive Plan Phase 7.3):** Ensure DOM updates for AI responses are simple, reliable, and directly managed by the chat interface component. Implement a clear "loading/thinking" state within the chat UI itself.
*   **Dashboard (`dashboard.html`, `dashboard.js`):**
    *   Display tracked events, fee categories (Low/Medium/High), and total savings clearly.
    *   Ensure responsive design and handle empty states gracefully (e.g., when no events are tracked).
*   **Design Preferences:**
    *   Adhere to the established design language: rounded UI elements, subtle shadows, clean modern layout.
    *   **Typography:** Use Red Hat Display and Paytone One as specified.
    *   **Color Palette:** Consistently apply the brand colors: #FAE355 (warm yellow), #9C39FF (primary purple), #FF6F66 (coral red-orange), #1B1620 (deep charcoal), #FFFFFF (clean white).
*   **Accessibility (A11y):** While not explicitly detailed as a deep V1 focus in the plan, strive for basic accessibility best practices (semantic HTML, keyboard navigability for key actions, sufficient color contrast where possible).

## 6. Data Extraction & Display (Frontend Role)

*   **Content Script Responsibilities:** The content script is responsible for initial DOM interaction to trigger extraction logic for `basePrice` and `totalPrice` (and other core details as per `EventModel.js`).
*   **Extraction Strategies:** Implement modular extraction strategies (selector-based, pattern-based) as per Phase 6 of the Proactive Plan. These strategies will be invoked by the content script.
    *   **Unit Test Extractors:** Write unit tests for regex or complex DOM selection logic within these strategies.
*   **Displaying Extracted Info:** The primary display of detailed fee breakdowns is simplified to fee categories in V1. The AI assistant will leverage extracted `basePrice` and `totalPrice` (passed as context) to discuss fee levels/percentages and categories.

## 7. Error Handling in UI

*   Provide user-friendly feedback for errors (e.g., API call failures, extraction issues if they impact user-facing info).
*   Avoid exposing raw technical error messages to the user.
*   Log detailed errors to the console for debugging.

## 8. Frontend Testing (Proactive Approach)

*   **Component Testing:** Where feasible, write simple tests for individual UI components, especially those with internal logic.
*   **Messaging Tests:** Create tests (manual or automated if possible) to verify message passing between content scripts, background, and UI pages for core workflows (e.g., auth status updates, AI chat request/response cycle with mock data).
*   **Shared Module Tests:** As part of the PoC for the bundling strategy, ensure shared modules are tested in their target environments.
*   **End-to-End (Manual for V1):** Conduct thorough manual end-to-end testing of all user flows, paying close attention to UI consistency, responsiveness, and error states.

## 9. Performance

*   **Lightweight Design:** Keep the extension lightweight and minimize its impact on browser performance.
*   **Efficient DOM Manipulation:** Use efficient methods for updating the DOM, especially for frequently changing content like AI chat messages.
*   **Optimize Asset Sizes:** Compress images and minify CSS/JS files (handled by the bundler).

By adhering to these guidelines, the frontend for TruFare V1 will be built on a solid, proactive foundation, reducing common pitfalls and facilitating a smoother development experience. 