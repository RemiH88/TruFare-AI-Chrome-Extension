# TruFare Backend Structure Document (V1 - Proactive Design)

This document details the design and architecture of the backend for the TruFare project Version 1. It is aligned with the "TruFare Extension v1: Proactive & Preventative Implementation Plan," emphasizing robust design, error prevention, and lessons learned from previous development cycles.

## 1. Backend Architecture

The TruFare V1 backend is built for clarity, efficiency, and maintainability, with a strong focus on preventing known issues.

*   **Modular Design:** Components (user management, event processing, AI interaction) are distinct modules. This is crucial for isolated testing and updates, a key principle of our proactive plan.
*   **Cloud-Based Services (Supabase):** We leverage Supabase for its integrated PostgreSQL database, authentication, and serverless functions (Edge Functions). This provides a reliable and scalable foundation.
*   **RESTful Communication & Clear Data Contracts:** APIs follow RESTful principles. **Critically, all API endpoints will have clearly defined and validated request/response data contracts (schemas/interfaces) from the outset** to prevent integration issues between frontend and backend.
*   **Scalability:** The architecture allows for future scaling, but V1 focuses on a solid, reliable core.

## 2. Database Management

TruFare V1 uses Supabase's managed PostgreSQL database.

*   **Database Technology:** Supabase with PostgreSQL.
*   **Data Handling:** Data is organized into logical tables. **Data integrity checks and validation (both at API and potentially database levels) are prioritized.**
*   **Data Management Practices:** Regular backups (managed by Supabase), encryption, and secure access controls are standard. **RLS policies will be rigorously tested early.**

## 3. Database Schema (V1 Focus)

The V1 schema is streamlined to support core functionalities, especially simplified fee categorization based on `basePrice` and `totalPrice`.

### Human Readable Schema Description (V1):

*   **`users` Table:** Stores user details (unique ID, email, name, creation timestamp) for Google Sign-In.
*   **`events` Table:** Contains event information: name, date, location, `source_platform` (e.g., "SeatGeek"), `ticket_url`, `eventTitle`, `eventDate`. **Crucially, for V1, this table will also store `original_price` (derived from extracted `basePrice`) and `total_price` (derived from extracted `totalPrice`) for each tracked event.** This simplifies fee categorization logic.
*   **`notifications` Table:** Logs alert preferences and notification history (basic structure for V1, can be expanded later).
*   **`conversations` Table:** Stores AI chat interactions, linking to a user and containing the message history for context and future analysis.
*   **`price_alerts` Table (Secondary for V1):** Keeps track of user-defined price alerts. While the schema is defined, full implementation of user-configurable alerts might be a post-V1 feature depending on development velocity.

**Note on `tickets` Table from Previous Designs:** For V1, to align with simplified fee categorization and reduce extraction complexity, a separate `tickets` table detailing individual fee components (service, delivery, etc.) is **deferred**. The `events` table will capture the necessary `original_price` and `total_price`.

### SQL Schema Example (V1 - PostgreSQL):

```sql
-- Table for user information
CREATE TABLE users (
    id UUID PRIMARY KEY, -- Often from Supabase Auth
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table for events, including V1 pricing model
CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- Link event to a user
    event_name TEXT NOT NULL,
    event_date TIMESTAMPTZ,
    location TEXT,
    source_platform TEXT, -- e.g., 'SeatGeek', 'Ticketmaster'
    ticket_url TEXT UNIQUE, -- Assuming one tracked instance per URL for a user
    original_price NUMERIC(10, 2), -- Derived from basePrice
    total_price NUMERIC(10, 2),   -- Derived from totalPrice
    -- Optional additional fields from EventModel that are consistently available
    venue TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    -- For V1, fee_category and fee_percentage will be calculated on-the-fly by the API
    -- but could be denormalized here in future versions if needed for performance.
    CONSTRAINT uq_user_event_url UNIQUE (user_id, ticket_url) -- Ensures a user tracks an event URL only once
);

-- Table for basic notification logging
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    event_id INTEGER REFERENCES events(id) ON DELETE SET NULL, -- Event might be deleted
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table for AI conversations
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    -- Stores an array of message objects, e.g., [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
    messages JSONB
);

-- Table for price alerts created by users (Secondary for initial V1 build)
CREATE TABLE price_alerts (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    event_id INTEGER REFERENCES events(id) ON DELETE CASCADE,
    target_price NUMERIC(10, 2),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Database Indexing Strategy (V1):

*   **Foreign Keys:** All foreign key columns (`user_id`, `event_id`) will be indexed by default by PostgreSQL upon FK creation, but verify.
*   **Frequent Lookups:** Index `users.email`, `events.user_id`, `events.ticket_url`, `conversations.user_id`.
*   **Sorting/Filtering:** Consider indexes on `events.created_at`, `events.event_date`, `notifications.created_at`, `conversations.updated_at` if frequently sorted or filtered by these.
*   **Proactive Testing:** Use `EXPLAIN ANALYZE` on common query patterns *early in development* to identify and add necessary indexes, rather than waiting for performance degradation.

## 4. API Design and Endpoints (V1)

RESTful API design with API versioning (e.g., `/api/v1/...`). Standardized error handling using appropriate HTTP status codes and consistent JSON error responses (e.g., `{ "error": "...", "message": "..." }`).

*   **Key Endpoints for V1:**

    *   **Authentication Endpoints (e.g., `/api/v1/auth/...`):**
        *   `POST /google/signin`: Handles Google Sign-In, token verification with Supabase Auth, user creation/retrieval.
        *   `POST /logout`: Handles user logout.
    *   **Event Data & Dashboard Endpoints (e.g., `/api/v1/events`, `/api/v1/dashboard`):**
        *   `POST /events`: Saves a tracked event. Expects `user_id`, `event_name`, `original_price`, `total_price`, `source_platform`, `ticket_url`, etc. **Rigorous input validation is key here.**
        *   `GET /dashboard/summary`: Retrieves tracked events for the authenticated user. **This endpoint will calculate and include `feePercentage` and `feeCategory` (Low/Medium/High) for each event on the fly.** Returns event list with pricing and fee category information.
        *   `DELETE /events/{eventId}`: Allows a user to delete a tracked event.
    *   **AI Assistant Endpoint (e.g., `/api/v1/ai/...`):**
        *   `POST /chat`: Receives user queries and relevant context (e.g., extracted event data from current page, conversation history). Interacts with Anthropic Claude Sonnet 3.5 and returns the assistant's response. Conversation history might be passed in the request or retrieved server-side based on a `conversation_id`.
    *   **Notification Endpoints (Basic for V1 - e.g., `/api/v1/notifications`):**
        *   `GET /notifications`: Retrieves notifications for the user.
        *   `POST /notifications/{notificationId}/read`: Marks a notification as read.

## 5. Hosting Solutions

*   **Supabase Cloud:** Hosts the PostgreSQL database and serverless functions (Edge Functions).

## 6. Infrastructure Components (V1 Focus)

*   **Serverless Functions (Supabase Edge Functions):** Used for:
    *   Backend API endpoint logic.
    *   Proxying requests to Anthropic Claude for the AI assistant.
    *   Potential data scraping tasks (see Data Scraping Strategy).
*   **Caching:** Basic caching strategies might be employed for frequently accessed, non-user-specific data if performance analysis deems it necessary. CDN for frontend assets is handled by extension packaging.

## 7. Security Measures (V1 - Proactive Emphasis)

*   **Authentication:** Google Sign-In (OAuth 2.0) via Supabase Auth.
*   **Data Encryption:** HTTPS for data in transit; Supabase handles encryption at rest.
*   **Input Validation: CRITICAL FOR V1.** All data received via API endpoints (payloads, query parameters) will undergo **strict validation** (data types, formats, presence of required fields, range checks) *before any processing*. This is a primary defense against common vulnerabilities and data corruption. Libraries like Zod or Joi might be used.
*   **Secrets Management:** Securely manage API keys and credentials using Supabase Vault or environment variables. **No hardcoding.** Regular audits of environment variable exposure.
*   **Access Controls (RLS):** Rigorously tested Row-Level Security policies in Supabase.
*   **Error Handling:** Consistent, non-revealing error messages to clients. Detailed logging server-side.
*   **Rate Limiting:** Basic rate limiting on sensitive or expensive endpoints (e.g., AI chat, event creation) to prevent abuse.

## 8. Monitoring and Maintenance (V1)

*   **Supabase Monitoring Tools:** Utilize built-in logging and monitoring.
*   **Error Tracking (e.g., Sentry - Optional for V1):** Consider integrating a dedicated error tracking service if budget/time allows.
*   **Proactive Log Reviews:** Regularly review logs for unusual activity or recurring errors.

## 9. V1 Backend Summary

The TruFare V1 backend prioritizes a stable, secure, and well-tested foundation. Key strengths for V1 include:
*   Simplified schema focused on core V1 features (fee categorization from base/total price).
*   Strong emphasis on proactive measures: early RLS testing, strict API input validation, clear data contracts, robust environment variable handling.
*   Clear API endpoints for core user flows: authentication, event tracking, dashboard summary (with fee categories), and AI chat.
*   Leveraging Supabase for database, auth, and serverless functions.

This design aims to prevent common errors experienced in past iterations and provide a solid platform for future enhancements post-V1.

### Data Scraping Strategy (V1 Context)

*   **Focus:** For V1, scraping will primarily target `basePrice` and `totalPrice` to support the simplified fee categorization.
*   **Execution:** Scraping tasks can be triggered from the frontend (content script identifying a page) with data passed to the background script, which then calls a backend endpoint. This backend endpoint might perform further validation or light processing but the primary extraction logic (DOM parsing) will reside in the frontend extraction strategies (as per the proactive implementation plan).
    *   Server-side scraping via Supabase Edge Functions could be a future enhancement for more complex scenarios or to offload client resources but is not the primary V1 model.
*   **Adaptability:** Extraction strategies in the frontend will be designed to be modular and adaptable to site changes (as detailed in the Proactive Implementation Plan).
*   **Error Handling & Monitoring:** Frontend extraction will report success/failure. Backend will validate submitted data.
