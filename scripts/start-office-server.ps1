<#
.SYNOPSIS
  Builds (if needed) and starts the Kaizen Request Monitoring App for Office LAN hosting on Windows.
#>
param(
  [int]$Port = 5000,
  [switch]$Rebuild
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

Write-Host "=== Kaizen Request Monitoring Office Server Launcher ===" -ForegroundColor Cyan

# 1. Ensure MongoDB service is running (if installed locally)
$mongoSvc = Get-Service -Name "MongoDB" -ErrorAction SilentlyContinue
if ($mongoSvc) {
  if ($mongoSvc.Status -ne 'Running') {
    Write-Host "Starting MongoDB Windows service..." -ForegroundColor Yellow
    Start-Service -Name "MongoDB"
  }
  Write-Host "MongoDB service status: Running" -ForegroundColor Green
} else {
  Write-Host "No local 'MongoDB' Windows service detected. Using MONGODB_URI from .env." -ForegroundColor Yellow
}

# 2. Create .env from .env.example if missing
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "Created .env from .env.example" -ForegroundColor Yellow
}

# 3. Install dependencies if missing
if (-not (Test-Path "node_modules")) {
  Write-Host "Installing server dependencies..." -ForegroundColor Yellow
  npm install
}
if (-not (Test-Path "client\node_modules")) {
  Write-Host "Installing client dependencies..." -ForegroundColor Yellow
  npm --prefix client install
}

# 4. Build frontend if missing or -Rebuild specified
if ($Rebuild -or -not (Test-Path "client\dist\index.html")) {
  Write-Host "Building React production bundle..." -ForegroundColor Yellow
  npm run build
}

# 5. Display Office LAN IP addresses
$ips = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -ne '127.0.0.1' -and $_.PrefixOrigin -ne 'WellKnown' } |
  Select-Object -ExpandProperty IPAddress

Write-Host "`nStarting server on port $Port..." -ForegroundColor Cyan
Write-Host "Local URL:      http://localhost:$Port" -ForegroundColor Green
foreach ($ip in $ips) {
  Write-Host "Office LAN URL: http://${ip}:$Port" -ForegroundColor Green
}
Write-Host "Note: If office PCs cannot connect, open TCP port $Port in Windows Defender Firewall." -ForegroundColor Gray

$env:NODE_ENV = "production"
$env:HOST = "0.0.0.0"
$env:PORT = "$Port"
node server/index.js
