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
const db = require('./config/db');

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

// ┌──────────────────────────────────────────────────────────────────┐
// │  📸  POWERPOINT — Slide : AUTOMATISATION EN TEMPS RÉEL          │
// │  Scheduler toutes les 60s : upcoming → live → finished + points │
// └──────────────────────────────────────────────────────────────────┘

// Met à jour les statuts en temps réel et calcule les points dès qu'un match se termine
async function autoUpdateMatchStatus() {
  try {
    const now = new Date();

    // upcoming → live quand l'heure du match est atteinte
    const [startedMatches] = await db.query(
      `UPDATE matches SET status = 'live' WHERE status = 'upcoming' AND match_date <= ?`,
      [now]
    );

    // live → finished après 95 minutes (durée standard d'un match)
    const cutoff = new Date(now.getTime() - 95 * 60 * 1000);
    const [finishedMatches] = await db.query(
      `UPDATE matches SET
        status = 'finished',
        result = CASE
          WHEN home_score IS NOT NULL AND home_score > away_score THEN 'home_win'
          WHEN home_score IS NOT NULL AND home_score < away_score THEN 'away_win'
          WHEN home_score IS NOT NULL THEN 'draw'
          ELSE NULL
        END
       WHERE status = 'live' AND match_date <= ?`,
      [cutoff]
    );

    // Si des matchs viennent de se terminer, calculer les points des parieurs
    if (finishedMatches.affectedRows > 0) {
      await db.query(`
        UPDATE users u
        JOIN predictions p ON u.id = p.user_id
        JOIN matches m ON p.match_id = m.id
        SET u.points = u.points + (p.stake * 2),
            p.points_won = p.stake * 2,
            p.status = 'win'
        WHERE m.status = 'finished'
          AND p.status = 'pending'
          AND p.prediction = m.result
          AND m.result IS NOT NULL
      `);
      await db.query(`
        UPDATE predictions p
        JOIN matches m ON p.match_id = m.id
        SET p.points_won = 0, p.status = 'loss'
        WHERE m.status = 'finished'
          AND p.status = 'pending'
          AND (p.prediction != m.result OR m.result IS NULL)
      `);
      console.log(`[StatusScheduler] ${finishedMatches.affectedRows} match(s) terminé(s) — points calculés`);
    }
    if (startedMatches.affectedRows > 0) {
      console.log(`[StatusScheduler] ${startedMatches.affectedRows} match(s) passé(s) en direct`);
    }
  } catch (err) {
    console.error('[StatusScheduler] Erreur :', err.message);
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

  // Vérification des statuts de matchs toutes les 60 secondes
  setInterval(autoUpdateMatchStatus, 60 * 1000);
  console.log('[StatusScheduler] Vérification des statuts activée (toutes les 60s)');
});
