# Kaizen Request Monitoring Sheet Web App

A full-stack web application built around `20260216_5Y_Kaizen request monitoring sheet.xlsx` with **MongoDB** persistence, Excel export/import, and office LAN server hosting support.

## Features

- **Exact 18-Column Monitoring Table**:
  1. `Control No`
  2. `Requested Date`
  3. `Shift` (`Yellow` / `White`)
  4. `Plant`
  5. `Requesting dept/line`
  6. `Kaizen name`
  7. `Qty`
  8. `Requested by`
  9. `Contact number`
  10. `Kaizen priority (Mention purpose)`
  11. `Kaizen priority required date`
  12. `Kaizen start date`
  13. `Kaizen completion date`
  14. `Kaizen carryout by`
  15. `Reason for pending`
  16. `Countermeasure`
  17. `Kaizen status` (`Pending`, `In Progress`, `Completed`, `On Hold`, `Cancelled`)
  18. `Kaizen taken by (Requestor's Name)`
- **Fast Data Entry & Editing**:
  - **Structured Entry Modal (`+ Add Entry`)**: Color-grouped form with DB auto-generated `Control No` and autocomplete suggestions for Plant, Dept/Line, Priority Purpose, and Carryout By.
  - **Inline Row Editing**: Double-click any row (or click the edit icon) to edit in place, plus one-click status updates.
- **Role-Based Login (`Admin` & `GL`)**:
  - **Admin**: Full access (add, edit, set/change `Cancelled` status, delete entries).
  - **GL (Group Leader)**: Can add and edit entries, but cannot delete entries and cannot set or change `Cancelled` status.
  - Default initial logins seeded when `users` is empty: `admin` / `admin123` and `gl` / `gl123`. User accounts are created and managed exclusively via the backend CLI (`npm run create-users` / `server/scripts/createUsers.js`) — no user creation UI is exposed. Users can change their own password via the header **Change Password** modal.
- **Dashboard & Graphs (`/dashboard`)**: Large interactive **By Plant / By Month** column charts, **Status Distribution** donut chart, and Shift/KPI cards.
- **Excel Export**:
  - **Export `.xlsx`**: Generates a styled workbook with `Yellow shift` and `White shift` sheets matching the original monitoring sheet layout.

---

## Project Structure

```text
Kaizendashboard/
├── client/                     # React + Vite + Tailwind CSS frontend
│   ├── public/tiei-logo.jpg
│   └── src/
│       ├── api/kaizenApi.js
│       ├── components/
│       │   ├── ImportExcelModal.jsx
│       │   ├── KaizenEntryModal.jsx
│       │   ├── KaizenTable.jsx
│       │   └── KpiCards.jsx
│       ├── constants/columns.js
│       ├── utils/formatters.js
│       └── App.jsx
├── server/                     # Node.js + Express + Mongoose API
│   ├── assets/tiei-logo.jpg
│   ├── config/
│   │   ├── constants.js
│   │   └── db.js
│   ├── models/KaizenRequest.js
│   ├── routes/kaizenRoutes.js
│   ├── services/excelService.js
│   ├── utils/dateUtils.js
│   ├── scripts/seed.js
│   ├── dev.js
│   └── index.js
├── scripts/
│   └── start-office-server.ps1 # Windows Office Server launcher
├── docs/
│   ├── MONGODB_SCHEMA.md       # MongoDB collection, fields, indexes, backups
│   ├── OFFICE_HOSTING_GUIDE.md # Windows, Linux, PM2, Firewall, Docker hosting
│   └── API_REFERENCE.md        # REST API & Excel import/export endpoints
├── ecosystem.config.js         # PM2 production config
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── package.json
```

---

## Quick Start

1. **Install dependencies**:
   ```bash
   npm run setup
   ```
2. **Ensure MongoDB is running** (`mongodb://127.0.0.1:27017/kaizen_monitoring` in `.env`).
3. **Optional — Seed 4 sample rows** for testing:
   ```bash
   npm run seed
   ```
4. **Development mode** (API on `:5000` + Vite HMR on `:5173`):
   ```bash
   npm run dev
   ```
5. **Production / Office Server mode** (single process on `:5000`):
   ```bash
   npm run build
   npm start
   ```
   Or on Windows PowerShell:
   ```powershell
   .\scripts\start-office-server.ps1
   ```

---

## Documentation

- [MongoDB Database Schema & Operations](docs/MONGODB_SCHEMA.md)
- [Office Server Hosting Guide](docs/OFFICE_HOSTING_GUIDE.md)
- [REST API Reference](docs/API_REFERENCE.md)
