# Office Server Hosting Guide

This guide explains how to host the **Kaizen Request Monitoring App** on an office server (Windows Server / Windows PC, Linux server, or Docker) so all employees on the office LAN can open the table in their browser and save entries to MongoDB.

---

## Architecture Overview

In production mode, **a single Node.js process** serves:
1. The built React monitoring table UI (`client/dist`)
2. The REST API (`/api/*`)
3. Direct persistence to MongoDB (`kaizen_monitoring` database)

The server binds to `0.0.0.0:5000` (configurable via `.env`), making it accessible from any computer on the same office network at `http://<OFFICE-SERVER-IP>:5000`.

---

## Option A: Windows Office Server / Windows PC (Recommended)

### 1. Prerequisites
- **Node.js 18+** (`node -v`)
- **MongoDB Community Server 7.0 or 8.0** running as a Windows Service (`MongoDB`)

Verify MongoDB is running in PowerShell:
```powershell
Get-Service MongoDB
```
If stopped, start it:
```powershell
Start-Service MongoDB
```

### 2. Configure Environment (`.env`)
Copy `.env.example` to `.env` (already created in this workspace) and review:

```ini
NODE_ENV=production
HOST=0.0.0.0
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/kaizen_monitoring
CORS_ORIGIN=*
CONTROL_NO_PREFIX=KZ
```

### 3. Install & Build
From the project root folder:
```powershell
npm run setup
npm run build
```

### 4. Quick Launch (Foreground Test)
Run the included PowerShell launcher script:
```powershell
.\scripts\start-office-server.ps1
```
Or run directly:
```powershell
npm start
```
It will print the local URL (`http://localhost:5000`) and all office LAN URLs (e.g., `http://192.168.1.50:5000`).

### 5. Open Windows Defender Firewall (So Office PCs Can Access It)
Run PowerShell **as Administrator** on the host machine:
```powershell
New-NetFirewallRule -DisplayName "Kaizen Monitoring App (Port 5000)" -Direction Inbound -Protocol TCP -LocalPort 5000 -Action Allow
```

### 6. Run 24/7 in the Background (Auto-Restart on Reboot)

#### Using PM2 (Simplest)
```powershell
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
```
To auto-start PM2 after Windows reboots, install `pm2-windows-startup` or create a Windows Task Scheduler task at startup running `pm2 resurrect`.

#### Or Using Windows Task Scheduler (No extra global packages)
1. Open **Task Scheduler** → **Create Task**.
2. Set **Run whether user is logged on or not** and trigger **At startup**.
3. Action: **Start a program**
   - Program/script: `C:\Program Files\nodejs\node.exe`
   - Arguments: `server\index.js`
   - Start in: `C:\Path\To\Kaizendashboard`

---

## Option B: Linux Office Server (Ubuntu / Debian / RHEL)

### 1. Install Dependencies & Build
```bash
npm run setup
npm run build
```

### 2. Ensure MongoDB is Running
```bash
sudo systemctl enable --now mongod
```

### 3. Create a `systemd` Service
Create `/etc/systemd/system/kaizen-monitoring.service`:

```ini
[Unit]
Description=Kaizen Request Monitoring Sheet App
After=network.target mongod.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/kaizen-monitoring
Environment=NODE_ENV=production
Environment=HOST=0.0.0.0
Environment=PORT=5000
Environment=MONGODB_URI=mongodb://127.0.0.1:27017/kaizen_monitoring
ExecStart=/usr/bin/node /opt/kaizen-monitoring/server/index.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now kaizen-monitoring
sudo systemctl status kaizen-monitoring
```

### 4. Optional Nginx Reverse Proxy (Access on Port 80 without `:5000`)
```nginx
server {
    listen 80;
    server_name kaizen.office.local _;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

---

## Option C: Docker Compose Hosting

If Docker Desktop / Docker Engine is installed on the office server, you can launch both **MongoDB 8.0** and the **Kaizen Monitoring App** in one command using the included `Dockerfile` and `docker-compose.yml`:

```bash
docker compose up -d --build
```

- App URL: `http://<SERVER-IP>:5000`
- MongoDB data persists across restarts in Docker volume `kaizen_mongo_data`.

---

## Creating User Accounts (Backend Script Only)

There is no UI screen to create users. Create `admin` and `gl` logins directly in MongoDB using `server/scripts/createUsers.js` (it reads `MONGODB_URI` from `.env`, so the same commands work on both your development laptop and the office server):

```powershell
# 1. Seed/ensure default accounts defined in DEFAULT_USERS (admin / gl)
npm run create-users

# 2. Create a specific GL or Admin user
node server/scripts/createUsers.js --username gl_yellow --name "Yellow Shift GL" --role gl --password "YourStrongPassword"

# 3. Update an existing user's password/role, list users, or disable/delete
node server/scripts/createUsers.js --username admin --name "Kaizen Admin" --role admin --password "NewAdminPassword" --update
node server/scripts/createUsers.js --list
node server/scripts/createUsers.js --disable gl_yellow
```

For Docker deployments, run inside the app container:
```bash
docker compose exec app npm run create-users
```

---

## Securing MongoDB (Recommended for Shared Servers)

If MongoDB is reachable beyond `127.0.0.1` or shared with other apps, enable authentication in MongoDB:

1. Create a dedicated user in `mongosh`:
   ```javascript
   use admin
   db.createUser({
     user: "kaizen_user",
     pwd: "CHANGE_THIS_PASSWORD",
     roles: [{ role: "readWrite", db: "kaizen_monitoring" }]
   })
   ```
2. Update `.env`:
   ```ini
   MONGODB_URI=mongodb://kaizen_user:CHANGE_THIS_PASSWORD@127.0.0.1:27017/kaizen_monitoring?authSource=admin
   ```
3. Restart the Node server.

---

## Troubleshooting

- **Other office PCs get "Connection Timed Out"**:
  - Verify `HOST=0.0.0.0` in `.env`.
  - Verify TCP port `5000` is allowed in Windows Defender Firewall / `ufw`.
  - Confirm the server's current IPv4 address using `ipconfig` (Windows) or `hostname -I` (Linux). Ideally assign a **static LAN IP** (e.g., `192.168.1.50`) to the office server.
- **Header badge shows "MongoDB Disconnected"**:
  - Check that `MongoDB` service is running (`Get-Service MongoDB` / `sudo systemctl status mongod`).
  - Check `MONGODB_URI` in `.env` and review `/api/health`.
- **Excel import fails**:
  - Ensure the uploaded file is `.xlsx` (not legacy `.xls`) and Row 2 (or rows 1–5) contains the standard headers including `Control No` and `Kaizen name`.
