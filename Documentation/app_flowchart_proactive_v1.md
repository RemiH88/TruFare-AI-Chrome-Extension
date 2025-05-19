flowchart TD
    A[User Discovers TruFare (Landing Page/Web Store)] --> B[User Installs Extension]
    B --> C{User Authentication State}
    C -- Not Authenticated --> D[Prompt Google Sign-In (on first meaningful action / dashboard access)]
    C -- Authenticated --> E[Extension Active & Ready]
    D --> E

    subgraph Using the Extension on a Ticket Page
        E_ON_PAGE[User Navigates to Ticket Page]
        E_ON_PAGE --> FP_APPEARS[Floating Button Appears]
        FP_APPEARS --> EXTRACT_AUTO[Automated Extraction (Base/Total Price, Core Details)]
        
        EXTRACT_AUTO --> FP_CLICK[User Clicks Floating Button]
        FP_CLICK --> CHAT_UI[Chat Interface Opens with Page Context]

        CHAT_UI --> Q_INPUT[User Asks AI Assistant (e.g., about fees, event details)]
        Q_INPUT --> AI_QUERY_PROCESS[AI Processes Query (utilizing extracted page data & backend services)]
        AI_QUERY_PROCESS --> AI_PROVIDES_INFO[AI Provides: Fee Category (Low/Med/High) & Percentage, Price Info, Event Details]

        CHAT_UI -- "Track This Event" Action --> TRACK_PROC[Event Tracking Initiated]
        TRACK_PROC --> DATA_TO_BACKEND[Event Data (Base/Total Price, User ID) Saved to Backend via API]
        DATA_TO_BACKEND --> DASH_MAY_UPDATE[Dashboard Data Potentially Updates in Real-time or on Next Load]
    end

    subgraph Dashboard Interaction
        USER_ACCESS_DASH[User Chooses to Access Dashboard]
        USER_ACCESS_DASH --> AUTH_CHECK_DASH{Authenticated?}
        AUTH_CHECK_DASH -- No --> D_SIGN_IN_DASH[Google Sign-In Prompt from Dashboard]
        AUTH_CHECK_DASH -- Yes --> FETCH_DASH_DATA[Dashboard Fetches Data from Backend API]
        D_SIGN_IN_DASH --> FETCH_DASH_DATA

        FETCH_DASH_DATA --> DASH_SHOWS[Dashboard Displays: Tracked Events, Fee Categories, Total Savings]
        DASH_SHOWS --> MNG_SETTINGS[User Manages Settings/Account from Dashboard]
        MNG_SETTINGS --> DASH_SHOWS
    end

    subgraph Notifications (Feature)
       DATA_TO_BACKEND --> CHECK_ALERTS[System Checks for Price Alerts (if user configured)]
       CHECK_ALERTS -- Alert Condition Met --> SEND_NOTIF[Send Real-Time Browser Notification]
    end

    E --> E_ON_PAGE
    E --> USER_ACCESS_DASH
end 