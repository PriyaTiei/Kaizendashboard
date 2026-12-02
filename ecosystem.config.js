module.exports = {
  apps: [
    {
      name: 'kaizen-monitoring-app',
      script: 'server/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 5000,
        MONGODB_URI: 'mongodb://127.0.0.1:27017/kaizen_monitoring',
      },
    },
  ],
};
