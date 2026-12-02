# REST API Reference

Base URL: `http://<server-host>:5000/api`

---

## Health Check

### `GET /api/health`
Returns HTTP server uptime and MongoDB connection status (`200` if connected, `503` if disconnected).

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "uptimeSeconds": 124,
  "timestamp": "2026-12-01T10:30:00.000Z",
  "mongodb": {
    "connected": true,
    "state": "connected",
    "database": "kaizen_monitoring",
    "host": "127.0.0.1",
    "port": 27017,
    "error": null
  }
}
```

---

## Authentication & Role-Based Access

All `/api/kaizens/*` and `/api/users/*` routes require an authenticated `HttpOnly` session cookie (`kaizen_session`) created via `POST /api/auth/login`.

- **`admin`**: Full access (create, edit, set/change `Cancelled` status, delete entries, import Excel, manage users).
- **`gl`** (Group Leader): Can view, export, create, and edit entries, **except**:
  - Cannot delete entries (`403 Forbidden`).
  - Cannot set `kaizenStatus` to `Cancelled` or change the status of an entry whose status is `Cancelled` (`403 Forbidden`).
  - Cannot access `/api/users` (`403 Forbidden`).

### Auth Endpoints
- `POST /api/auth/login` — Body: `{ "username": "...", "password": "..." }`
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/me` — Returns current logged-in user (`{ user }`)
- `POST /api/auth/change-password` — Body: `{ "currentPassword": "...", "newPassword": "..." }`

### User Account Provisioning (Backend Script Only)
There are no public or UI endpoints for creating/managing user accounts. Create and manage `admin` / `gl` users directly in MongoDB using the backend script:
- `npm run create-users` — Seeds `DEFAULT_USERS` from `server/scripts/createUsers.js` into MongoDB
- `node server/scripts/createUsers.js --username <id> --name "<Display Name>" --role <admin|gl> --password "<pass>" [--update]`
- `node server/scripts/createUsers.js --list | --enable <id> | --disable <id> | --delete <id>`

---

## Kaizen Monitoring Entries

### `GET /api/kaizens`
Lists Kaizen requests with filtering, sorting, and pagination.

**Query Parameters:**
- `shift`: `All` | `Yellow` | `White`
- `status`: `All` | `Pending` | `In Progress` | `Completed` | `On Hold` | `Cancelled`
- `plant`: Plant name or `All`
- `search`: Substring search across Control No, Plant, Dept/Line, Kaizen name, Requested by, Contact, Priority purpose, Carryout by, Reason for pending, Countermeasure, Taken by
- `dateFrom`, `dateTo`: `YYYY-MM-DD` filter on `requestedDate`
- `overdueOnly`: `true` to return records past `priorityRequiredDate` that are not Completed/Cancelled
- `sortBy`: Any of the 18 camelCase field keys (`controlNo`, `requestedDate`, etc.)
- `sortDir`: `asc` | `desc` (default `desc`)
- `page`: Page number (default `1`)
- `limit`: Page size (default `50`, `0` = return all rows)

### `GET /api/kaizens/stats`
Returns total counts, shift counts (`All`, `Yellow`, `White`), status breakdown, overdue count, and plant breakdown. Accepts optional `?shift=Yellow|White`.

### `GET /api/kaizens/options`
Returns column metadata (`columns`), enum options (`shifts`, `statuses`), and merged autocomplete suggestions (`plants`, `depts`, `carryoutBy`, `priorityPurposes`) combining built-in plant defaults with distinct values from MongoDB.

### `GET /api/kaizens/next-control-no`
Returns a preview of the next DB-generated Control No based on `CONTROL_NO_PREFIX` (default `KZ`, e.g., `KZ-2026-001`) and the `counters` collection.

### `GET /api/kaizens/:id`
Fetches a single Kaizen document by MongoDB `_id`.

### `POST /api/kaizens`
Creates a new Kaizen monitoring record (`201 Created`). The server atomically generates and assigns the next sequential `controlNo` from MongoDB (any client-supplied `controlNo` is ignored).

**Example Body:**
```json
{
  "requestedDate": "2026-12-01",
  "shift": "Yellow",
  "plant": "GD",
  "requestingDeptLine": "Head machining",
  "kaizenName": "Tool holder shadow tray",
  "qty": 2,
  "requestedBy": "Ashok",
  "contactNumber": "9845099887",
  "kaizenPriorityPurpose": "4S Improvement",
  "priorityRequiredDate": "2026-12-10",
  "kaizenStatus": "Pending"
}
```

### `PUT /api/kaizens/:id`
Updates editable fields on an existing record (`200 OK`). `controlNo` is immutable and cannot be changed.

### `PATCH /api/kaizens/:id`
Partially updates one or more editable fields (used by inline status changes). `controlNo` is immutable.

### `DELETE /api/kaizens/:id`
Deletes a record permanently from MongoDB (`200 OK`). Deleted Control Nos are not reused while other records exist for that year; if the last remaining record for that year is deleted, the sequence resets to `001`.

---

## Excel Export & Import

### `GET /api/kaizens/export`
Generates and downloads an `.xlsx` workbook matching `20260216_5Y_Kaizen request monitoring sheet.xlsx` with `Yellow shift` and `White shift` sheets, TIEI header banner, and all 18 columns. Supports the same filter query parameters as `GET /api/kaizens`.

### `POST /api/kaizens/import`
Accepts `multipart/form-data` with:
- `file`: `.xlsx` workbook file
- `mode`: `skip` (default, skips existing `controlNo`) or `upsert` (updates matching `controlNo`)

**Response (`200 OK`):**
```json
{
  "totalParsed": 12,
  "inserted": 10,
  "updated": 0,
  "skipped": 2,
  "parseErrors": [],
  "dbErrors": []
}
```
