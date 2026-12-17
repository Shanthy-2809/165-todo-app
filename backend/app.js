
const express = require('express');
const path = require('path');
const helmet = require('helmet');

// Chargement des variables d'environnement
process.loadEnvFile(path.join(__dirname, '.env'));

if (process.env.NODE_ENV !== 'test' && !process.env.JWT_SECRET) {
  throw new Error('Missing JWT_SECRET environment variable (see .env.example)');
}

const { connectDB, disconnectDB, mongoose } = require('./config/database');
const models = require('./models');
const router = require('./routes');

const PORT = process.env.PORT || '3000';
const ENV = process.env.NODE_ENV || 'development';

let app;
let server;

function createApp() {
  if (app) return app;

  app = express();

  // Conservation de la configuration de sécurité d'origine
  app.use(
    helmet({
      hsts: false,
      contentSecurityPolicy: {
        directives: { 'upgrade-insecure-requests': null }
      }
    })
  );

  // Distribution du frontend
  app.use(express.static(path.join(__dirname, '../frontend/dist')));

  app.use(express.json());

  // Routes de l'API
  app.use(router);

  if (process.env.NODE_ENV === 'test') {
    const testApi = require('./routes/test.api');
    app.use('/test', testApi);
  }

  // Gestion des routes API inexistantes
  app.use('/api', (req, res) => {
    res.status(404).json({ message: 'Route introuvable' });
  });

  // Redirection vers le frontend
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
  });

  // Gestion des erreurs
  app.use((err, req, res, next) => {
    console.error('ERROR: ', err);

    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'JSON invalide' });
    }

    return res.status(500).json({ message: 'Erreur serveur' });
  });

  return app;
}

async function initApp(options = {}) {
  const { listen = true, port = PORT } = options;

  const theApp = createApp();

  // Connexion à MongoDB
  await connectDB();

  // Mise à disposition des modèles pour les contrôleurs
  theApp.locals.models = models;

  if (listen) {
    server = theApp.listen(port, () => {
      console.info(`Serveur sur le port ${port} (env: ${ENV})`);
    });
  }

  return { app: theApp, server, db: mongoose };
}

// Arrêt du serveur et fermeture de la connexion MongoDB
async function stopApp() {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );

    server = undefined;
  }

  await disconnectDB();
}

module.exports = { createApp, initApp, stopApp };

if (require.main === module) {
  initApp({ listen: true }).catch((err) => {
    console.error("Impossible de démarrer l'app:", err);
    process.exit(1);
  });
}
