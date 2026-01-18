# Project Context - Twilio SMS Sender

This document provides context for future development and AI assistant sessions.

## Overview

A bulk SMS sender application with a React frontend and Deno backend, designed
for serverless deployment on Deno Deploy. Includes Clerk authentication with
user approval system.

## Architecture

### Serverless Design

The app is designed to work on Deno Deploy, which means:

- **No disk storage** - Files are processed in-memory, not saved to disk
- **Stateless** - Each request is independent (though we use module-level
  variables for session state)
- **File processing flow**:
  1. User uploads file via frontend
  2. File is sent to `/api/sms/preview` as multipart/form-data
  3. Backend parses file in-memory, returns parsed phone numbers
  4. Frontend stores `validPhones` in React state
  5. User composes message (optional title + body) and clicks send
  6. Frontend sends `{ phones: [...], message: "..." }` to `/api/sms/send`

### Tech Stack

**Backend:**

- Runtime: Deno
- Framework: Hapi.js (`@hapi/hapi`)
- File parsing: `xlsx` library (npm:xlsx@^0.18.5)
- SMS: Twilio SDK
- Auth: Clerk JWT verification via JWKS

**Frontend:**

- Build: Vite
- Framework: React 18 + TypeScript
- Styling: Tailwind CSS
- File upload: react-dropzone
- Auth: Clerk React SDK

## Key Files

### Backend

| File                                      | Purpose                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `backend/src/server.ts`                   | Main server, static file serving, route registration             |
| `backend/src/routes/sms.ts`               | All SMS API endpoints                                            |
| `backend/src/services/xlsx.ts`            | XLSX parsing with column auto-detection + country code detection |
| `backend/src/services/csv.ts`             | CSV parsing with column auto-detection + country code detection  |
| `backend/src/services/twilio.ts`          | Twilio SMS sending                                               |
| `backend/src/services/reportGenerator.ts` | Generates SMS delivery report                                    |
| `backend/src/middleware/auth.ts`          | Clerk JWT authentication                                         |

### Frontend

| File                                          | Purpose                                                          |
| --------------------------------------------- | ---------------------------------------------------------------- |
| `frontend/src/App.tsx`                        | Main dashboard, state management, useAuth integration            |
| `frontend/src/api/client.ts`                  | API functions with token getter                                  |
| `frontend/src/components/AuthWrapper.tsx`     | Sign-in UI + permission checking (approved metadata)             |
| `frontend/src/components/FileUpload.tsx`      | Drag & drop file upload                                          |
| `frontend/src/components/StatsCards.tsx`      | Parsing statistics display                                       |
| `frontend/src/components/PhoneTabs.tsx`       | Tabbed view of phone categories (valid, invalid, warnings, etc.) |
| `frontend/src/components/SendProgress.tsx`    | SMS sending progress                                             |
| `frontend/src/components/MessageComposer.tsx` | Title + message input with live preview                          |

## Authentication Flow

### Clerk Setup

1. Frontend uses `@clerk/clerk-react` with `ClerkProvider`
2. `useAuth()` hook provides `getToken()` function
3. Token is passed to API client via `setTokenGetter()`
4. All API calls include `Authorization: Bearer <token>` header
5. Backend verifies JWT against Clerk's JWKS endpoint

### Permission System

Users must have `approved: true` in their Clerk public metadata:

```json
{
  "approved": true
}
```

The `AuthWrapper` component checks this:

- Uses `useUser()` to get `user.publicMetadata.approved`
- If not approved, shows "Permission Required" page
- If approved, renders the dashboard

### Environment Variables

**Backend (.env):**

```
TWILIO_ACCOUNT_SID=xxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_PHONE_NUMBER=+1xxx
CLERK_ISSUER=https://xxx.clerk.accounts.dev
```

**Frontend (.env):**

```
VITE_CLERK_PUBLISHABLE_KEY=pk_test_xxx
```

## Phone Validation Rules

### Valid Formats

Only US and Mexico numbers are accepted:

- `+1` followed by exactly 10 digits (USA/Canada)
- `+52` followed by exactly 10 digits (Mexico)
- `+521` followed by exactly 10 digits (Mexico mobile - deprecated but accepted)

Regex: `/^\+(1|52|521)\d{10}$/`

### Entry Types

| Type                 | Description                                     |
| -------------------- | ----------------------------------------------- |
| `validPhones`        | Array of normalized phone strings               |
| `invalidEntries`     | Wrong format, includes reason with country hint |
| `warningEntries`     | +521 format (works but should be +52)           |
| `missingCodeEntries` | 10 digits without country code                  |
| `duplicateEntries`   | Already seen in file                            |
| `emptyEntries`       | Empty cells                                     |

### Country Code Detection

When a number is invalid, the parser attempts to identify the country:

```typescript
const COUNTRY_CODES = {
  "34": "Spain 🇪🇸",
  "33": "France 🇫🇷",
  "49": "Germany 🇩🇪",
  // ... 70+ countries
};
```

This adds helpful hints like:

```
Invalid format. Expected +1 or +52 followed by 10 digits (Possible country: Spain 🇪🇸)
```

## API Endpoints

### POST /api/sms/preview

Parses uploaded file and returns phone number analysis.

**Request:** multipart/form-data

- `file`: The CSV/XLSX file
- `filename`: Original filename (required for type detection)

**Response:**

```json
{
  "success": true,
  "validPhones": ["+11234567890"],
  "invalidEntries": [{ "cell": "E5", "value": "+34...", "reason": "..." }],
  "warningEntries": [{ "cell": "E10", "value": "+521...", "reason": "..." }],
  "missingCodeEntries": [...],
  "duplicateEntries": [...],
  "emptyEntries": [...],
  "stats": { "total": 100, "valid": 85, ... }
}
```

### POST /api/sms/send

Sends SMS to provided phone numbers.

**Request:** application/json

```json
{
  "phones": ["+11234567890"],
  "message": "Title\n\nMessage body"
}
```

### GET /api/sms/report

Returns SMS delivery report (after sending).

### GET /api/sms/parse-report

Returns file parsing report (after uploading).

## Reports

### Parse Report (`/api/sms/parse-report`)

Generated after file upload. Shows issues to fix in source file:

- Invalid entries with cell location and country hint
- Missing country code entries
- +521 warnings
- Duplicates
- Empty cells

### Send Report (`/api/sms/report`)

Generated after sending SMS. Shows delivery status only:

- Summary (total attempted, successful, failed)
- Message content sent
- Successful deliveries (phone + Twilio message ID)
- Failed deliveries (phone + error message)

## Message Composer

The message composer has two fields:

1. **Title/Header** (optional) - Appears at top of SMS
2. **Message Body** - Main message content

Combined format sent to Twilio:

```
[Title]

[Message body]
```

Features:

- Character count (includes both fields)
- SMS segment counter (160 chars per segment)
- Live preview of combined message

## Development Commands

```bash
# Backend (from backend/)
deno task dev    # Development with watch mode
deno task start  # Production mode

# Frontend (from frontend/)
npm run dev      # Development server on :5173
npm run build    # Build to ../static/

# Full production (from backend/)
deno task start  # Serves API + static files on :3000
```

## Known Considerations

### Hapi.js Multipart Handling

When using `output: "data"` mode in Hapi's payload config:

- File data comes as `Uint8Array` / `Buffer`
- File metadata (`hapi.filename`) is NOT available
- Solution: Frontend sends filename as a separate form field

### Clerk Token Flow

The frontend uses a token getter pattern:

1. `App.tsx` calls `setTokenGetter(getToken)` from `useAuth()`
2. `api/client.ts` uses this getter for all API calls
3. Tokens are fetched fresh for each request

### Unicode Control Characters

Phone numbers may contain invisible Unicode characters (copy/paste from web):

- Cleaned with regex: `/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g`

## Recent Changes (January 2026)

1. **Clerk authentication** with JWT verification on backend
2. **User approval system** via public metadata (`approved: true`)
3. **Permission Required page** for unapproved users
4. **Message composer** with title/header field and live preview
5. **Two separate reports**: Parse Report (file issues) and Send Report
   (delivery status)
6. **Country code detection** for invalid numbers (70+ countries with flags)
7. **+521 warnings** for deprecated Mexico mobile format
8. **Token getter pattern** for reliable Clerk token handling
