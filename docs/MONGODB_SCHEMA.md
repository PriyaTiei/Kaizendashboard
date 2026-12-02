# MongoDB Database Documentation

This application persists all Kaizen monitoring records in **MongoDB** using Mongoose.

## 1. Connection & Namespace

| Property | Default Value | Environment Variable |
|---|---|---|
| Connection URI | `mongodb://127.0.0.1:27017/kaizen_monitoring` | `MONGODB_URI` |
| Database Name | `kaizen_monitoring` | Derived from URI |
| Primary Collection | `kaizen_requests` | Fixed in `KaizenRequest` model |
| Sequence Counter Collection | `counters` | Fixed in `Counter` model (`_id`: `kaizen_<PREFIX>_<YEAR>`) |
| Users & Auth Collection | `users` | Fixed in `User` model (`username`, `role`: `'admin'` \| `'gl'`, `passwordHash`) |

---

## 2. Collection Schema (`kaizen_requests`)

Every document maps 1-to-1 to the 18 columns of `20260216_5Y_Kaizen request monitoring sheet.xlsx`, plus Mongoose audit timestamps (`createdAt`, `updatedAt`).

| # | Excel Header | MongoDB Field | BSON Type | Required | Default | Constraints / Notes |
|---:|---|---|---|---|---|---|
| 1 | `Control No` | `controlNo` | `String` | Yes | Auto | Auto-generated from DB (`KZ-YYYY-NNN`), immutable on edit, **unique** index |
| 2 | `Requested Date` | `requestedDate` | `Date` | Yes | — | Stored at UTC midnight (`00:00:00.000Z`) |
| 3 | `Shift` | `shift` | `String` | Yes | — | Enum: `'Yellow'` \| `'White'` |
| 4 | `Plant` | `plant` | `String` | Yes | — | Trimmed, max 100 chars (e.g. `GD`, `TNGA`, `PE`) |
| 5 | `Requesting dept/line` | `requestingDeptLine` | `String` | Yes | — | Trimmed, max 150 chars |
| 6 | `Kaizen name` | `kaizenName` | `String` | Yes | — | Trimmed, max 300 chars |
| 7 | `Qty` | `qty` | `Number` (Int) | Yes | `1` | Whole number `>= 1` |
| 8 | `Requested by` | `requestedBy` | `String` | Yes | — | Trimmed, max 120 chars |
| 9 | `Contact number` | `contactNumber` | `String` | No | `""` | Trimmed, max 40 chars (string preserves leading zeros) |
| 10 | `Kaizen priority (Mention purpose)` | `kaizenPriorityPurpose` | `String` | No | `""` | Trimmed, max 300 chars |
| 11 | `Kaizen priority required date` | `priorityRequiredDate` | `Date \| null` | No | `null` | Target completion date (UTC midnight) |
| 12 | `Kaizen start date` | `startDate` | `Date \| null` | No | `null` | Actual work start date (UTC midnight) |
| 13 | `Kaizen completion date` | `completionDate` | `Date \| null` | No | `null` | Actual completion date (UTC midnight) |
| 14 | `Kaizen carryout by` | `carryoutBy` | `String` | No | `""` | Trimmed, max 120 chars |
| 15 | `Reason for pending` | `reasonForPending` | `String` | No | `""` | Trimmed, max 500 chars |
| 16 | `Countermeasure` | `countermeasure` | `String` | No | `""` | Trimmed, max 500 chars |
| 17 | `Kaizen status` | `kaizenStatus` | `String` | Yes | `'Pending'` | Enum: `'Pending'` \| `'In Progress'` \| `'Completed'` \| `'On Hold'` \| `'Cancelled'` |
| 18 | `Kaizen taken by (Requestor's Name)` | `takenByRequestorName` | `String` | No | `""` | Trimmed, max 120 chars |
| — | *(System)* | `createdAt` | `Date` | Auto | Auto | Added by Mongoose `timestamps: true` |
| — | *(System)* | `updatedAt` | `Date` | Auto | Auto | Added by Mongoose `timestamps: true` |

---

## 3. Indexes

Defined in [KaizenRequest.js](file:///c:/Users/Priyanka/OfficeProjects/Kaizendashboard/server/models/KaizenRequest.js):

1. `{ controlNo: 1 }` (`unique: true`) — Prevents duplicate Control Numbers.
2. `{ shift: 1, requestedDate: -1 }` — Fast tab filtering (`Yellow` / `White`) sorted newest-first.
3. `{ kaizenStatus: 1, shift: 1 }` — Fast dashboard KPI & status filtering.
4. `{ plant: 1 }` — Fast Plant filter dropdown queries.
5. `{ priorityRequiredDate: 1 }` — Fast Overdue Target date checks.

---

## 4. Sample Document in MongoDB

```json
{
  "_id": "67c05a1f8a9b3c0012a4b901",
  "controlNo": "KZ-2026-001",
  "requestedDate": "2026-02-16T00:00:00.000Z",
  "shift": "Yellow",
  "plant": "GD",
  "requestingDeptLine": "Head machining",
  "kaizenName": "Air Gun Hook & Hose Retractor Stand",
  "qty": 4,
  "requestedBy": "Nagalinga",
  "contactNumber": "9845011223",
  "kaizenPriorityPurpose": "Safety - Eliminate trip hazard near station 4",
  "priorityRequiredDate": "2026-02-22T00:00:00.000Z",
  "startDate": "2026-02-17T00:00:00.000Z",
  "completionDate": "2026-02-20T00:00:00.000Z",
  "carryoutBy": "Manjunath",
  "reasonForPending": "",
  "countermeasure": "",
  "kaizenStatus": "Completed",
  "takenByRequestorName": "Nagalinga",
  "createdAt": "2026-02-16T08:15:00.000Z",
  "updatedAt": "2026-02-20T16:40:00.000Z"
}
```

---

## 5. Useful `mongosh` Commands

Open MongoDB Shell on the office server:

```powershell
mongosh mongodb://127.0.0.1:27017/kaizen_monitoring
```

Common queries:

```javascript
// Count all requests
db.kaizen_requests.countDocuments()

// Count by shift
db.kaizen_requests.aggregate([
  { $group: { _id: "$shift", total: { $sum: 1 } } }
])

// List all pending Yellow shift requests
db.kaizen_requests.find({ shift: "Yellow", kaizenStatus: "Pending" }).pretty()

// List indexes
db.kaizen_requests.getIndexes()
```

---

## 6. Backup & Restore

### Daily Database Backup (`mongodump`)

```powershell
mongodump --uri="mongodb://127.0.0.1:27017/kaizen_monitoring" --out="C:\Backups\kaizen_monitoring_2026-12-01"
```

### Restore from Backup (`mongorestore`)

```powershell
mongorestore --uri="mongodb://127.0.0.1:27017/kaizen_monitoring" --drop "C:\Backups\kaizen_monitoring_2026-12-01\kaizen_monitoring"
```

> **Tip:** You can also click **Export .xlsx** in the web app at any time to download a formatted Excel backup with `Yellow shift` and `White shift` sheets.
