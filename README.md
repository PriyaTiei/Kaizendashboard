# Kaizen Monitoring Dashboard

A full-stack manufacturing Kaizen management web app built with **React + Tailwind CSS + shadcn/ui**, **Node.js / Express**, and **MongoDB**. It digitizes the shop-floor **Monitoring Sheet**, the **Kaizen Processing Request Sheet (`TIEI_MNT_EDM-040-1`)** with sketch uploads & A4 print, and an Admin-only **Work Details & Cost Reduction (`CR`)** register.

> **New to the project?** Start with the **[Complete Project Guide](docs/PROJECT_GUIDE.md)** — written in plain English so anyone (even without a coding background) can understand how every screen, role, formula, and file works.

---

## Key Features

- **5 Integrated Screens**:
  1. **Monitoring Sheet (`/`)**: 18-column Excel-compatible table with Yellow/White shift tabs, 5 clickable KPI cards (`Total Kaizens`, `Pending`, `In Progress`, `Completed`, `Overdue Target`), inline cell editing, search/plant/date filters, 15-second live background sync, `.xlsx` export, and Admin `.xlsx` import.
  2. **Kaizen Request Sheet (`/request-sheet`)**: Digital **TIEI_MNT_EDM-040-1** form with TPM pillar tags, Day 1–Day 4 time logs, estimation & quality confirmation, **drawing/sketch upload** (browse, drag-drop, or `Ctrl+V` clipboard paste; PNG/JPG/WEBP up to 8 MB), fullscreen zoom, and **Print A4** layout.
  3. **Monitoring Dashboard (`/dashboard`)**: Plant-wise / Month-wise Kaizen charts and interactive Status Distribution donut chart with drill-down filters.
  4. **Work Details (`/work-details` — Admin Only)**: Separate ledger with sequential `Sl No.`, auto-derived `Month`, `Week No.`, `Year`, inclusive `Time taken (in days)`, built-in **Tab 2 (`VENDOR.`) & Tab 3 (`INHOUSE`) steel cost calculator**, `CR = Total Vendor Cost - Total IH Cost`, and 3-tab Excel export (`Data`, `VENDOR.`, `INHOUSE`).
  5. **Work Details Dashboard (`/work-details-dashboard` — Admin Only)**: Cost savings KPIs (`Total Vendor Cost`, `Total In-House Cost`, `Cost Savings (CR)` & `% saved`), Monthly / Plant-wise / Doer-wise charts, and component cost breakdown.

- **Role-Based Access & Column Ownership (`GL` vs `Admin`)**:
  - **Gray columns (`2–9` Requestor & `18` Handover)**: Editable by **`GL`** (Group Leader); read-only for `Admin`.
  - **Orange columns (`10–11` Priority & Target Date) & White columns (`12–17` Execution & Status)**: Editable by **`Admin`** (TNGA Dept); read-only for `GL`.
  - **Admin-only privileges**: Setting/changing `Cancelled` status, deleting entries, importing Excel sheets, and accessing `Work Details` & `Work Details Dashboard`.
  - User accounts are managed via the backend CLI (`npm run create-users` / `server/scripts/createUsers.js`). Any user can change their own password in-app via the User Menu -> **Change Password**.

---

## Project Structure

```text
Kaizendashboard/
├── client/                     # React 18 + Vite 5 + Tailwind CSS + shadcn/ui (TIEI Blue UI)
│   └── src/
│       ├── api/kaizenApi.js
│       ├── components/         # Page views, modals, sidebar, & ui/ shadcn primitives
│       ├── constants/columns.js
│       ├── utils/
│       └── App.jsx
├── server/                     # Node.js + Express + Mongoose + ExcelJS + Multer
│   ├── assets/tiei-logo.jpg
│   ├── config/
│   ├── middleware/
│   ├── models/                 # KaizenRequest, KaizenWorkDetail, Counter, User
│   ├── routes/                 # authRoutes, kaizenRoutes, workDetailRoutes
│   ├── services/               # controlNoService, excelService, userSeedService, workDetailCalc
│   ├── utils/
│   ├── uploads/drawings/       # Uploaded drawing images for Kaizen Request Sheets
│   ├── scripts/                # createUsers.js, seed.js, seedDummy50.js, importWorkDetails.js
│   ├── dev.js
│   └── index.js
├── scripts/
│   └── start-office-server.ps1 # Windows Office Server launcher
├── docs/
│   ├── PROJECT_GUIDE.md        # Complete plain-English project guide (start here!)
│   ├── API_REFERENCE.md        # REST API endpoints, auth cookies, role rules & formulas
│   ├── MONGODB_SCHEMA.md       # All 4 collections, indexes, queries & backup/restore
│   └── OFFICE_HOSTING_GUIDE.md # Windows, Linux, PM2, Firewall & Docker hosting guide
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
2. **Configure environment** (copy `.env.example` to `.env` and ensure MongoDB is running at `MONGODB_URI`, default `mongodb://127.0.0.1:27017/kaizen_monitoring`).
3. **Optional — Seed sample data or import historical Work Details**:
   ```bash
   npm run seed
   npm run import:work-details
   ```
4. **Create users** (or rely on initial `admin` / `gl` seed when `users` is empty):
   ```bash
   npm run create-users
   ```
5. **Development mode** (API on `:5000` + Vite HMR on `:5173`):
   ```bash
   npm run dev
   ```
6. **Production / Office Server mode** (single process on `:5000`):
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

- **[Complete Project Guide (Plain-English Everything)](docs/PROJECT_GUIDE.md)**
- **[REST API Reference](docs/API_REFERENCE.md)**
- **[MongoDB Database Schema & Operations](docs/MONGODB_SCHEMA.md)**
- **[Office Server Hosting Guide](docs/OFFICE_HOSTING_GUIDE.md)**
