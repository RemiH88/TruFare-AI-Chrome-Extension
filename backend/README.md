# Backend for TruFare AI Chrome Extension

This directory contains all the server-side code for the TruFare AI Chrome Extension.

## Supabase Client Usage

When interacting with Supabase from the backend, two types of clients can be initialized:

1.  **Standard Client (User Context):**
    *   Initialized with the public `anon` key or, more commonly, with a user's JWT.
    *   **Always respects Row Level Security (RLS) policies.**
    *   This client should be used for all operations that are initiated by a user and must adhere to their permissions (e.g., fetching their profile, creating their own events, etc.).
    *   The user's JWT should be securely passed from the frontend to the backend for such operations.

2.  **Admin Client (`supabaseAdmin` - Service Role Context):**
    *   Initialized with the **`service_role` key**.
    *   **Bypasses ALL Row Level Security (RLS) policies.** It has superuser-like access to the database.
    *   The `service_role` key is highly sensitive and **MUST** be kept secure on the backend (e.g., as an environment variable) and never exposed to the frontend or client-side code.

### When to Use the `supabaseAdmin` Client (Service Role)

The admin client should be used sparingly and only for operations that legitimately require bypassing RLS. Examples include:

*   **System-Level Administrative Tasks:** Performing batch operations, data migrations, or running administrative scripts that need to operate on data across all users (e.g., nightly data cleanup, system-wide analytics).
*   **Trusted Server-Side Logic Operating Outside User Permissions:**
    *   Internal processes that require broader access than a single user's RLS would allow (e.g., a moderation system, internal data aggregation for admin dashboards).
    *   Certain parts of complex user lifecycle events if RLS would otherwise block a necessary system action (e.g., creating associated records in multiple tables immediately after user signup where the user themselves might not yet have direct RLS permission for all sub-actions).
*   **Interacting with `auth` schema for administrative user management** (if not using the Supabase Management API for such tasks).

### When NOT to Use the `supabaseAdmin` Client

*   **Never for user-initiated operations that should be subject to their permissions.** If a user is fetching their profile or creating an event for themselves, use the standard client with their JWT.
*   **Never expose the `service_role` key to the frontend (browser extension or any client-side application).**
*   Avoid using it as a shortcut to bypass RLS for regular data access just because it seems easier. RLS is a critical security boundary.

Properly distinguishing between these client usages is crucial for maintaining the security and integrity of the application data. 