# TruFare Extension Messaging Contract v1.0

This document outlines the contract for messages passed between different components of the TruFare browser extension (e.g., Content Scripts, Background Script, Popup).

**Last Updated:** (Will be updated as changes are made)
**Version:** 1.0

## General Message Structure

All messages should follow this basic structure:

```json
{
  "type": "MESSAGE_TYPE_AS_STRING",
  "payload": { /* Relevant data for the message type */ }
}
```

## Messages

### 1. Content Script -> Background Script

*   **Message Type:** `FLOATING_BUTTON_CLICKED`
    *   **Purpose:** Sent when the user clicks the floating action button injected by the content script.
    *   **Payload:** `{ "pageUrl": "string" }` (The URL of the page where the button was clicked).
    *   **Background Script Action (Initial):** Log receipt of the message. (Later: Potentially open chat UI, trigger other actions).

*   **Message Type:** `EXTRACTION_RESULT` (Placeholder for Phase 4)
    *   **Purpose:** Sent by the content script when it has successfully extracted ticket data from a webpage.
    *   **Payload:** `{ "eventDetails": { /* Object structure based on EventModel.js */ } }` (e.g., `{ "basePrice": number, "totalPrice": number, "sourcePlatform": "string", "ticketUrl": "string", ... }`).
    *   **Background Script Action:** Forward the extracted data to the backend API (`POST /api/events`).

### 2. Background Script -> Content Script

*   **Message Type:** `SHOW_CHAT_UI` (Placeholder)
    *   **Purpose:** Instructs the content script to display/render the chat interface.
    *   **Payload:** `{ "conversationId": "string" (optional) }` (To load a specific conversation).
    *   **Content Script Action:** Render or make visible the chat UI component.

*   **Message Type:** `AUTH_STATUS_CHANGED` (Placeholder for Phase 3)
    *   **Purpose:** Informs content scripts (and other UI parts like popups or sidebars) of a change in the user's authentication state.
    *   **Payload:** `{ "isAuthenticated": boolean, "user": { /* user details */ } (optional) }`.
    *   **Content Script Action:** Update UI elements that depend on authentication state (e.g., show/hide elements, change user display).

### 3. Background Script -> Popup Script

*   **Message Type:** `POPUP_DATA_UPDATE` (Placeholder)
    *   **Purpose:** Sent by the background script to provide data to be displayed in the extension's popup.
    *   **Payload:** `{ "summary": { /* Data for popup, e.g., dashboard summary */ } }`.
    *   **Popup Script Action:** Update the popup's DOM with the received data.

## Versioning and Updates

*   This contract will be versioned. Any breaking changes will result in a minor or major version increment.
*   Refer to this document as the source of truth for message structures. 