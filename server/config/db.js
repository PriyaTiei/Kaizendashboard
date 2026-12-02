const mongoose = require('mongoose');

let lastConnectionError = null;

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kaizen_monitoring';
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    lastConnectionError = null;
    console.log(`[MongoDB] Connected: ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    return mongoose.connection;
  } catch (err) {
    lastConnectionError = err.message;
    console.error(`[MongoDB] Connection failed (${mongoUri}):`, err.message);
    throw err;
  }
}

function getDBStatus() {
  const stateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1,
    state: stateMap[readyState] || 'unknown',
    database: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
    port: mongoose.connection.port || null,
    error: lastConnectionError,
  };
}

module.exports = {
  connectDB,
  getDBStatus,
};
