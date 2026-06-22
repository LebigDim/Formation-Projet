const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Initialisation de l'application Express
const app = express();
const PORT = process.env.PORT || 3000;

// Configuration des Middlewares
// CORS est configuré pour accepter les requêtes de vos pages front-end locales (fichiers HTML)
app.use(cors({
  origin: '*', // Permet toutes les connexions (pratique pour tester localement avec des fichiers open via navigateur)
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Analyse les requêtes entrantes avec du contenu JSON (remplace body-parser)
app.use(express.json());

// Importation des routes API
const authRoutes = require('./routes/authRoutes');
const matchRoutes = require('./routes/matchRoutes');
const predictionRoutes = require('./routes/predictionRoutes');
const rankingRoutes = require('./routes/rankingRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Branchement des routes de l'API REST
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/rankings', rankingRoutes);
app.use('/api/admin', adminRoutes);

// Route de base pour s'assurer que le serveur fonctionne
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: "Serveur API BetZone opérationnel !",
    version: "1.0.0",
    simulationMode: process.env.API_FOOTBALL_SIMULATE === 'true' || !process.env.API_FOOTBALL_KEY
  });
});

// Gestionnaire d'erreurs global (fallback)
app.use((err, req, res, next) => {
  console.error('[Erreur Serveur Global]', err);
  res.status(500).json({
    success: false,
    message: "Une erreur interne est survenue sur le serveur.",
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

const footballApiService = require('./services/footballApiService');

const SYNC_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

async function autoSync() {
  try {
    console.log('[AutoSync] Synchronisation automatique des matchs Ligue 1...');
    await footballApiService.syncMatches();
    console.log('[AutoSync] Synchronisation terminée.');
  } catch (err) {
    console.error('[AutoSync] Erreur :', err.message);
  }
}

// Lancement du serveur d'écoute
app.listen(PORT, async () => {
  console.log('====================================================');
  console.log(`[BetZone Server] Démarré avec succès !`);
  console.log(`[BetZone Server] API disponible sur : http://localhost:${PORT}`);
  console.log('====================================================');

  // Sync initiale au démarrage
  await autoSync();

  // Sync automatique toutes les 30 minutes
  setInterval(autoSync, SYNC_INTERVAL_MS);
  console.log('[AutoSync] Mise à jour automatique activée (toutes les 30 min)');
});
