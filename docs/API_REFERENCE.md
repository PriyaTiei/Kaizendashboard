# REST API Reference

Base URL: `http://<server-host>:5000/api`  
Authentication: Cookie-based HMAC-SHA256 JWT (`kaizen_session`, `httpOnly`, 24h TTL). Send `credentials: 'include'` from browsers.

---

## Quick Endpoint Map

| Group | Access | Base Path |
| :--- | :--- | :--- |
| Health Check | Public | `/api/health` |
| Authentication | Mixed (`/login`, `/logout` public; `/me`, `/change-password` authenticated) | `/api/auth/*` |
| Shared Kaizen Requests & Drawings | Authenticated (`gl` and `admin`, with field-level & action locks) | `/api/kaizens/*` |
| Work Details & Cost Reduction (CR) | **Admin only (`requireRole('admin')`)** | `/api/work-details/*` |

> **User Provisioning Note**: There is no `/api/users` HTTP endpoint. Create, list, update, disable, or delete accounts from the server terminal using `server/scripts/createUsers.js` (`npm run create-users`).

---

## 1. System Health

### `GET /api/health`
Returns server uptime and MongoDB connection state (`200` when connected, `503` when degraded).

```json
{
  "status": "ok",
  "uptimeSeconds": 142,
  "timestamp": "2026-12-06T12:00:00.000Z",
  "mongodb": {
    "connected": true,
    "readyState": 1,
    "host": "127.0.0.1",
    "port": 27017,
    "name": "kaizen_monitoring"
  }
}
```

---

## 2. Authentication (`/api/auth`)

### `POST /api/auth/login`
Authenticates an active user and sets the `kaizen_session` cookie.

- **Body**: `{ "username": "gl", "password": "..." }`
- **Responses**:
  - `200`: `{ "user": { "id", "username", "name", "role" } }`
  - `400`: Missing username or password
  - `401`: Invalid credentials
  - `403`: Account is disabled (`isActive: false`)

### `POST /api/auth/logout`
Clears the `kaizen_session` cookie and returns `{ "ok": true }`.

### `GET /api/auth/me`
*(Requires `requireAuth`)* Returns `{ "user": { "id", "username", "name", "role" } }` or `401`.

### `POST /api/auth/change-password`
*(Requires `requireAuth`)* Updates the logged-in user's password hash (`crypto.scryptSync`).

- **Body**: `{ "currentPassword": "...", "newPassword": "..." }` *(minimum 4 characters)*
- **Responses**: `200` `{ "ok": true, "message": "Password changed successfully" }`, `400` validation failure, `401` wrong current password.

---

## 3. Shared Kaizen Requests (`/api/kaizens`)

All routes under `/api/kaizens` require authentication (`requireAuth`).

### `GET /api/kaizens/options`
Returns column metadata (`KAIZEN_COLUMNS`), `shifts` (`["Yellow", "White"]`), `statuses` (`["Pending", "In Progress", "Completed", "On Hold", "Cancelled"]`), and merged autocomplete suggestions (`plants`, `depts`, `carryoutBy`, `priorityPurposes`).

### `GET /api/kaizens/next-control-no`
Previews the next auto-generated Control No (for example `KZ-2026-001`) without reserving it.

### `GET /api/kaizens/stats`
Returns dashboard KPI totals and breakdowns.
- **Query Param**: `shift` (`All` | `Yellow` | `White`)
- **Response Fields**: `total`, `yellowCount`, `whiteCount`, `statuses` map, `overdue`, `byPlant`, `byMonth`.

### `GET /api/kaizens`
Lists `kaizen_requests` with pagination, sorting, and filtering.

- **Query Parameters**:
  - `shift`: `All` | `Yellow` | `White`
  - `status`: `All` | `Pending` | `In Progress` | `Completed` | `On Hold` | `Cancelled`
  - `plant`: `All` | plant name
  - `search`: Case-insensitive regex across `controlNo`, `plant`, `requestingDeptLine`, `kaizenName`, `requestedBy`, `contactNumber`, `kaizenPriorityPurpose`, `carryoutBy`, `reasonForPending`, `countermeasure`, `takenByRequestorName`
  - `dateFrom`, `dateTo`: `YYYY-MM-DD` bounds on `requestedDate`
  - `overdueOnly`: `'true'` filters open items whose `priorityRequiredDate < todayUTC`
  - `sortBy`: Any key in `KAIZEN_COLUMNS`, `createdAt`, `updatedAt` (default `requestedDate`)
  - `sortDir`: `asc` | `desc` (default `desc`)
  - `page`: Page number (default `1`)
  - `limit`: `1..500` (default `50`; `0` returns all rows)

### `GET /api/kaizens/:id`
Returns a single `KaizenRequest` document by MongoDB `_id`.

### `POST /api/kaizens`
Creates a new Kaizen request. `controlNo` is always allocated atomically on the server via `allocateNextControlNo()`. Only `admin` may set initial `kaizenStatus` to `"Cancelled"`.

### `PUT /api/kaizens/:id`
Full update (used by detailed Request Sheet save). Preserves immutable `controlNo` and enforces `Cancelled` status rules (`admin` only).

### `PATCH /api/kaizens/:id`
Partial / inline update. Strictly enforces **column ownership & status locks**:
- **`gl` users** can patch **only** `GL_EDITABLE_FIELDS`:
  `requestedDate`, `shift`, `plant`, `requestingDeptLine`, `kaizenName`, `qty`, `requestedBy`, `contactNumber`, `takenByRequestorName` (plus extended Request Sheet fields not in `ADMIN_EDITABLE_FIELDS`). Attempting to patch orange/white Admin fields returns `403`.
- **`admin` users** can patch **only** `ADMIN_EDITABLE_FIELDS`:
  `kaizenPriorityPurpose`, `priorityRequiredDate`, `startDate`, `completionDate`, `carryoutBy`, `reasonForPending`, `countermeasure`, `kaizenStatus` (plus extended Request Sheet fields not in `GL_EDITABLE_FIELDS`). Attempting to patch gray GL fields returns `403`.
- **Cancelled Rule**: Only `admin` may set `kaizenStatus` to `"Cancelled"` or modify a record currently marked `"Cancelled"`.

### `DELETE /api/kaizens/:id`
*(Admin only — `requireRole('admin')`)* Deletes the Kaizen record, removes any attached drawing image file on disk, and syncs the counter sequence.

### Drawing Attachment Endpoints (`/api/kaizens/:id/drawing`)
- `GET /api/kaizens/:id/drawing` — Streams the uploaded drawing image (`Cache-Control: no-store`).
- `POST /api/kaizens/:id/drawing` — Uploads or replaces a drawing (`multipart/form-data`, field name `drawing`; accepts PNG, JPG/JPEG, or WEBP up to **8 MB**; saved in `server/uploads/drawings/`).
- `DELETE /api/kaizens/:id/drawing` — Unlinks the image from disk and clears `drawingFile`.

### Excel Import & Export
- `GET /api/kaizens/export` — Downloads `.xlsx` workbook (`Yellow shift` and `White shift` sheets with TIEI logo). Supports `shift`, `status`, `plant`, `search`, `dateFrom`, `dateTo`, `overdueOnly` query filters.
- `POST /api/kaizens/import` *(Admin only)* — Imports `.xlsx` (`multipart/form-data`, field name `file`, max **10 MB**) with `mode` = `skip` (default) or `upsert`. Returns `{ totalParsed, inserted, updated, skipped, parseErrors, dbErrors }`.

---

## 4. Work Details & Cost Reduction (`/api/work-details`)

**Strictly Admin-only**: every endpoint enforces `requireAuth` + `requireRole('admin')`. `gl` users receive `403`.

### `GET /api/work-details/options`
Returns `shifts`, `statuses`, distinct/suggested `plants`, `lineDepts`, `doneBy` technicians, and sorted available `years`.

### `GET /api/work-details/next-sl-no`
Previews the next sequential integer `slNo`.

### `POST /api/work-details/calculate`
Server-side calculation engine mirroring Excel **Tab 2 (`VENDOR.`)**, **Tab 3 (`INHOUSE`)**, schedule derivation, and `CR` math.

- **Body**:
  - `requestDate`, `startDate`, `handoverDate` *(optional dates for `schedule`)*
  - `vendorCalc`: `{ lengthMm, breadthMm, thicknessMm, densityKgPerCum (7850), materialRatePerKg (100), workingHours, operatorRatePerHr (350) }`
  - `ihCalc`: same shape with default `operatorRatePerHr: 300`
  - `applyMode`: `'none'` | `'vendor-material'` | `'vendor-labour'` | `'vendor-all'` | `'ih-material'` | `'ih-labour'` | `'ih-all'` | `'all'`
  - Direct cost overrides: `vendorMaterialCost`, `vendorLabourCost`, `vendorPowerCost`, `vendorTransportationCost`, `ihMaterialCost`, `ihLabourCost`, `ihConsumablesCost`, `ihPowerCost`
- **Response**: `{ schedule, vendorFormula, ihFormula, totals, savingsPct }`.

### `GET /api/work-details/stats`
Returns KPI totals matching query filters: `total`, `totalQty`, `totalVendorCost`, `totalIhCost`, `totalCr`, `savingsPct`, and per-shift counts.

### `GET /api/work-details/analytics`
Returns aggregated chart datasets (`summary`, `byMonth`, `byPlant`, `byDoer`, and component breakdowns) filtered by `shift`, `year`, `month`, `status`, `plant`, `dateFrom`, `dateTo`, and `search`.

### `GET /api/work-details/export`
Downloads `Kaizen_Work_Details_CR_YYYY-MM-DD.xlsx` with live Excel formulas across 3 sheets: `Data`, `VENDOR.`, and `INHOUSE`.

### Standard CRUD (`/api/work-details`)
- `GET /api/work-details` — Paginated list (`shift`, `status`, `plant`, `year`, `month`, `dateFrom`, `dateTo`, `search`, `sortBy`, `sortDir`, `page`, `limit`). Search supports numeric exact match on `slNo`.
- `POST /api/work-details` — Creates record with server-allocated `slNo`, computed `month`/`weekNo`/`year`/`timeTakenDays`, and computed `totalVendorCost`, `totalIhCost`, `cr`.
- `PUT /api/work-details/:id` — Full update with recomputed schedule & CR totals (`slNo` remains unique/preserved).
- `PATCH /api/work-details/:id` — Partial / inline update; automatically recomputes derived schedule fields and cost totals whenever dates or cost fields change.
- `DELETE /api/work-details/:id` — Permanently deletes a work detail record.
