const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { connectDB, getDBStatus } = require('./config/db');
const { ensureDefaultUsers } = require('./services/userSeedService');
const authRoutes = require('./routes/authRoutes');
const kaizenRoutes = require('./routes/kaizenRoutes');
const workDetailRoutes = require('./routes/workDetailRoutes');

const app = express();

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';

// Configure helmet safely for internal HTTP LAN office hosting
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
  })
);

const corsOriginRaw = process.env.CORS_ORIGIN || '*';
const corsOptions =
  corsOriginRaw === '*'
    ? { origin: true, credentials: true }
    : {
        origin: corsOriginRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        credentials: true,
      };
app.use(cors(corsOptions));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  const db = getDBStatus();
  res.status(db.connected ? 200 : 503).json({
    status: db.connected ? 'ok' : 'degraded',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    mongodb: db,
  });
});

// Reject API requests cleanly if MongoDB is disconnected
function requireDBConnected(req, res, next) {
  if (!getDBStatus().connected) {
    return res.status(503).json({
      error: 'Database is not connected. Verify MongoDB service is running.',
    });
  }
  return next();
}

app.use('/api/auth', requireDBConnected, authRoutes);
app.use('/api/kaizens', requireDBConnected, kaizenRoutes);
app.use('/api/work-details', requireDBConnected, workDetailRoutes);

// Serve built React frontend in production (or whenever client/dist exists)
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      message: 'Kaizen Request Monitoring API is running. Run "npm run build" to serve the web UI.',
      health: '/api/health',
      endpoints: '/api/kaizens',
    });
  });
}

// Global error handler
app.use((err, req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

function getLanUrls(port) {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const entries of Object.values(interfaces)) {
    for (const addr of entries || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  return urls;
}

async function startServer() {
  try {
    await connectDB();
    await ensureDefaultUsers();
  } catch (err) {
    console.error('[Startup] Starting HTTP server in degraded mode (waiting for MongoDB)...');
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`[Server] Listening on http://${HOST}:${PORT}`);
    console.log(`[Server] Local URL: http://localhost:${PORT}`);
    const lanUrls = getLanUrls(PORT);
    if (lanUrls.length > 0) {
      console.log(`[Server] Office LAN URL(s): ${lanUrls.join(', ')}`);
    }
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
