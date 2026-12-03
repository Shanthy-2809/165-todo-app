module.exports = {
  apps: [
    {
      name: 'server',
      script: './app.js',
      env_production: {
        NODE_ENV: 'production',
        PORT: 80
      },
      exec_mode: 'cluster',
      instances: 0
    }
  ]
};
