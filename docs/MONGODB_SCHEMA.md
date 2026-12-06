# MongoDB Database Documentation

This application stores all records in **MongoDB** (`kaizen_monitoring` database) using Mongoose schemas, plus drawing image binaries stored on disk in `server/uploads/drawings/`.

---

## 1. Connection & Collections Overview

| Collection | Purpose | Model File |
|---|---|---|
| `kaizen_requests` | Shared 18-column Monitoring Sheet rows + extended A4 Request Sheet fields + `drawingFile` metadata | [KaizenRequest.js](../server/models/KaizenRequest.js) |
| `kaizen_work_details` | Admin-only Work Details & Cost Reduction (`CR`) register imported/managed separately | [KaizenWorkDetail.js](../server/models/KaizenWorkDetail.js) |
| `counters` | Atomic sequence counters (`kaizen_<PREFIX>_<YEAR>` for `Control No`, `work_detail_slno` for `Sl No.`) | [Counter.js](../server/models/Counter.js) |
| `users` | Login accounts (`username`, `name`, `role`: `'admin'` \| `'gl'`, `passwordHash`, `isActive`) | [User.js](../server/models/User.js) |

**Connection Environment Variable**: `MONGODB_URI` (default: `mongodb://127.0.0.1:27017/kaizen_monitoring`).

---

## 2. Collection: `kaizen_requests`

### 2A. Core 18 Monitoring Sheet Columns

Every document stores the 18 Monitoring Sheet columns (with role ownership enforced by `PATCH /api/kaizens/:id`).

| # | Header | Field | Type | Owner / Color | Default | Constraints / Notes |
|---:|---|---|---|---|---|---|
| 1 | `Control No` | `controlNo` | `String` | Auto (`KZ-YYYY-NNN`) | Auto | Required, immutable, **unique** index, max 60 chars |
| 2 | `Requested Date` | `requestedDate` | `Date` | `GL` (Gray) | — | Required, stored at UTC midnight |
| 3 | `Shift` | `shift` | `String` | `GL` (Gray) | — | Required, enum: `'Yellow'` \| `'White'` |
| 4 | `Plant` | `plant` | `String` | `GL` (Gray) | — | Required, max 100 chars |
| 5 | `Requesting dept/line` | `requestingDeptLine` | `String` | `GL` (Gray) | — | Required, max 150 chars |
| 6 | `Kaizen name` | `kaizenName` | `String` | `GL` (Gray) | — | Required, max 300 chars |
| 7 | `Qty` | `qty` | `Number` (Int) | `GL` (Gray) | `1` | Required, integer `>= 1` |
| 8 | `Requested by` | `requestedBy` | `String` | `GL` (Gray) | — | Required, max 120 chars |
| 9 | `Contact number` | `contactNumber` | `String` | `GL` (Gray) | `""` | Max 40 chars |
| 10 | `Kaizen priority (Mention purpose)` | `kaizenPriorityPurpose` | `String` | `Admin` (Orange) | `""` | Max 300 chars |
| 11 | `Kaizen priority required date` | `priorityRequiredDate` | `Date \| null` | `Admin` (Orange) | `null` | Target date (UTC midnight) |
| 12 | `Kaizen start date` | `startDate` | `Date \| null` | `Admin` (White) | `null` | Actual start date (UTC midnight) |
| 13 | `Kaizen completion date` | `completionDate` | `Date \| null` | `Admin` (White) | `null` | Actual completion date (UTC midnight) |
| 14 | `Kaizen carryout by` | `carryoutBy` | `String` | `Admin` (White) | `""` | Max 120 chars |
| 15 | `Reason for pending` | `reasonForPending` | `String` | `Admin` (White) | `""` | Max 500 chars |
| 16 | `Countermeasure` | `countermeasure` | `String` | `Admin` (White) | `""` | Max 500 chars |
| 17 | `Kaizen status` | `kaizenStatus` | `String` | `Admin` (White) | `'Pending'` | Enum: `'Pending'` \| `'In Progress'` \| `'Completed'` \| `'On Hold'` \| `'Cancelled'` |
| 18 | `Kaizen taken by (Requestor's Name)` | `takenByRequestorName` | `String` | `GL` (Gray) | `""` | Max 120 chars |

### 2B. Extended Request Sheet (`TIEI_MNT_EDM-040-1`) & System Fields

- **Workshop Details**: `requestDeptSlNo` (`String`), `priorityCategory` (`String`), `machine` (`String`), `material` (`String`), `thickness` (`String`), `purposeDetail` (`String`), `gapPointSlNo` (`String`)
- **Rework & Signoffs**: `reworkReason`, `reworkTl`, `reworkGl`, `totalWorkTime`, `doneBySign`, `drawingCheckedTl`, `drawingCheckedGl`, `receiverSign` (`String`), `auditDate`, `receiverDate` (`Date | null`)
- **Pillar Checkboxes**: `pillarTags` (`[String]`, allowed: `4S`, `APM`, `TRM`, `STW`, `LPM`, `DPM`, `OM`, `QPM`, `CaPM`, `CPM`, `SH`, `EI`)
- **Day Logs (`dayLogs`, up to 4 entries)**: `[{ day, startDate, completeDate, startTime, completeTime, totalTime }]` (`_id: false`)
- **Cost Estimation (`estimation`)**: `{ materialCost, manHrsCost, process, machineCost, finalCost }` (`_id: false`)
- **Quality Confirmation (`qualityConfirmation`)**: `{ dimension, painting (default 'NOT DONE'), checkedByTl, verifiedByGl }` (`_id: false`)
- **Drawing Metadata (`drawingFile`)**: `{ filename, originalName, mimeType, size, uploadedAt } | null` (image file saved under `server/uploads/drawings/`)
- **System Fields**: `isDummy` (`Boolean`, `select: false`), `createdAt` (`Date`), `updatedAt` (`Date`)

### 2C. Indexes (`kaizen_requests`)
1. `{ controlNo: 1 }` (`unique: true`)
2. `{ shift: 1, requestedDate: -1 }`
3. `{ kaizenStatus: 1, shift: 1 }`
4. `{ plant: 1 }`
5. `{ priorityRequiredDate: 1 }`

---

## 3. Collection: `kaizen_work_details` (Admin Only)

Stores the separate Fabrication Work Details & Cost Reduction (`CR`) register in [KaizenWorkDetail.js](../server/models/KaizenWorkDetail.js).

| Group | Fields & Types | Notes / Formulas |
|---|---|---|
| **Identity & Request** | `slNo` (`Number`, unique), `shift` (`'Yellow'` \| `'White'`), `plant` (`String`), `lineDept` (`String`), `requestedBy` (`String`), `jobName` (`String`), `qtyRequested` (`Number` Int `>= 1`) | `slNo` allocated atomically via `work_detail_slno` counter |
| **Schedule & Derived** | `requestDate` (`Date`, req), `startDate` (`Date \| null`), `month` (`Number \| null`), `weekNo` (`Number \| null`), `year` (`Number \| null`), `handoverDate` (`Date \| null`), `timeTakenDays` (`Number \| null`) | Derived automatically in [workDetailCalc.js](../server/services/workDetailCalc.js) (`weekNo` is UTC Sunday-start; `timeTakenDays = max(1, (handoverDate - baseDate) + 1)`) |
| **Execution** | `status` (enum same as Monitoring, default `'Pending'`), `doneBy` (`String`), `reasonForPending` (`String`), `countermeasure` (`String`) | `importSource` (`String`) tracks imported Excel origin |
| **Tab 2 / Tab 3 Inputs** | `vendorCalc`, `ihCalc`: `{ lengthMm, breadthMm, thicknessMm, densityKgPerCum (7850), materialRatePerKg (100), workingHours, operatorRatePerHr (350 Vendor / 300 IH) }` | Subschema `_id: false`; mirrors Excel `VENDOR.` and `INHOUSE` calculator sheets |
| **Vendor Costs (₹)** | `vendorMaterialCost`, `vendorLabourCost`, `vendorPowerCost`, `vendorTransportationCost`, `totalVendorCost` | `totalVendorCost = sum` of the 4 Vendor cost inputs |
| **In-House Costs (₹)** | `ihMaterialCost`, `ihLabourCost`, `ihConsumablesCost`, `ihPowerCost`, `totalIhCost` | `totalIhCost = sum` of the 4 In-House cost inputs |
| **Savings** | `cr` (`Number`) | `cr = totalVendorCost - totalIhCost` (recomputed on every save) |
| **Audit Timestamps** | `createdAt`, `updatedAt` (`Date`) | Managed by Mongoose `timestamps: true` |

### Indexes (`kaizen_work_details`)
1. `{ slNo: 1 }` (`unique: true`)
2. `{ requestDate: -1, slNo: -1 }`
3. `{ shift: 1, requestDate: -1 }`
4. `{ status: 1, shift: 1 }`
5. `{ plant: 1 }`
6. `{ year: 1, month: 1 }`

---

## 4. Collections: `counters` & `users`

### `counters` ([Counter.js](../server/models/Counter.js))
- `_id`: `'kaizen_<PREFIX>_<YEAR>'` (e.g., `kaizen_KZ_2026`) or `'work_detail_slno'`
- `seq`: integer sequence counter

### `users` ([User.js](../server/models/User.js))
- `username`: `String` (`lowercase`, `trim`, min 2, max 40, **unique** index)
- `name`: `String` (display name, max 80)
- `role`: `'admin'` \| `'gl'` (default `'gl'`)
- `passwordHash`: `String` (`select: false`, `scrypt` salted hash `<salt>:<hex>`)
- `isActive`: `Boolean` (default `true`; disabling prevents login without deleting history)
- `createdAt`, `updatedAt`: `Date`

---

## 5. Useful `mongosh` & Backup Commands

Open MongoDB Shell:
```powershell
mongosh mongodb://127.0.0.1:27017/kaizen_monitoring
```

Common queries:
```javascript
// Count documents in both Kaizen collections
db.kaizen_requests.countDocuments()
db.kaizen_work_details.countDocuments()

// List users (without password hashes)
db.users.find({}, { username: 1, name: 1, role: 1, isActive: 1 }).pretty()

// View total Cost Reduction (CR) across all Work Details
db.kaizen_work_details.aggregate([
  { $group: { _id: null, count: { $sum: 1 }, totalCR: { $sum: "$cr" } } }
])
```

Daily backup & restore:
```powershell
# Backup entire database
mongodump --uri="mongodb://127.0.0.1:27017/kaizen_monitoring" --out="C:\Backups\kaizen_monitoring_2026-12-06"

# Restore database from backup
mongorestore --uri="mongodb://127.0.0.1:27017/kaizen_monitoring" --drop "C:\Backups\kaizen_monitoring_2026-12-06\kaizen_monitoring"
```

> **Note**: Drawing attachments uploaded on the Request Sheet are stored on disk in `server/uploads/drawings/` rather than inside BSON documents — include that folder in your regular server backup alongside `mongodump`.
