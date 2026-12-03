// app.js
const express = require('express');
const path = require('path');
const helmet = require('helmet');

// Load env vars (path relative to this file, so it works from any folder)
process.loadEnvFile(path.join(__dirname, '.env'));

if (process.env.NODE_ENV !== 'test' && !process.env.JWT_SECRET) {
  throw new Error('Missing JWT_SECRET environment variable (see .env.example)');
}

const { sequelize: db } = require('./config/database');
const { initModels } = require('./models');
const router = require('./routes');

const PORT = process.env.PORT || '3000';
const ENV = process.env.NODE_ENV || 'development';

let app; // singleton Express app
let server; // http.Server

function createApp() {
  if (app) return app;

  app = express();

  // Security headers. HSTS and upgrade-insecure-requests are off because students run
  // the app over plain http on localhost (enable them when deploying behind https).
  app.use(
    helmet({
      hsts: false,
      contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } }
    })
  );

  // Serve the built frontend (npm run build in frontend/)
  app.use(express.static(path.join(__dirname, '../frontend/dist')));

  app.use(express.json());

  // API routes
  app.use(router);

  // TEST-ONLY helper: reset DB between specs
  if (process.env.NODE_ENV === 'test') {
    const testApi = require('./routes/test.api');
    app.use('/test', testApi);
  }

  // Unknown API route: answer with JSON, not with the SPA page
  app.use('/api', (req, res) => {
    res.status(404).json({ message: 'Route introuvable' });
  });

  // Fallback to SPA index
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  });

  // Error handler (must be last, 4 arguments). Express 5 sends async errors here.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error('ERROR: ', err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'JSON invalide' });
    }
    return res.status(500).json({ message: 'Erreur serveur' });
  });

  return app;
}

/**
 * Initialize DB + models and (optionally) start listening.
 * @param {{listen?: boolean, port?: string|number}} options
 * @returns {Promise<{app: import('express').Express, server?: import('http').Server, db: any}>}
 */
async function initApp(options = {}) {
  const { listen = true, port = PORT } = options;

  const theApp = createApp();

  await db.authenticate();

  // Initialize all models & expose to controllers
  const models = initModels(db);
  theApp.locals.models = models;

  // Sync schema (or run migrations if you prefer)
  await db.sync();

  if (listen) {
    server = theApp.listen(port, () => {
      console.info(`Serveur sur le port ${port} (env: ${ENV})`);
    });
  }

  return { app: theApp, server, db };
}

/** Gracefully stop the server (useful in tests) */
async function stopApp() {
  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    server = undefined;
  }
}

module.exports = { createApp, initApp, stopApp };

// If run directly (node app.js), start the server.
if (require.main === module) {
  initApp({ listen: true }).catch((err) => {
    console.error("Impossible de démarrer l'app:", err);
    process.exit(1);
  });
}
