const express = require('express');
const cors = require('cors');
require('dotenv').config();

/* expres */
const app = express();
const PORT = process.env.PORT || 3000;

/* cors accepte les requetes page html locale */
app.use(cors({
  origin: '*',  /* permet les co (test local) */
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

/* lis le body et parse */
app.use(express.json());

/* Routes API */
const authRoutes = require('./routes/authroutes');
const matchRoutes = require('./routes/matchroutes');
const predictionRoutes = require('./routes/predictionroutes');
const rankingRoutes = require('./routes/rankingroutes');

/* branchement API rest */
app.use('/api/auth', authRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/rankings', rankingRoutes);

/* route base pour voir si server on */
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: "Serveur API BetZone opérationnel !",
    version: "1.0.0"
  });
});

const footballApiService = require('./services/footballapiservice');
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

/* mettre a jours points etc statut */
async function autoUpdateMatchStatus() {
  try {
    const now = new Date();

    // a venir -> live quand c l'heure
    const [startedMatches] = await db.query(
      `UPDATE matches SET status = 'live' WHERE status = 'upcoming' AND match_date <= ?`,
      [now]
    );

    /* live -> fini apres 95 mn */
    const cutoff = new Date(now.getTime() - 95 * 60 * 1000);
    const [matchesToFinish] = await db.query(
      `SELECT id, home_score, away_score FROM matches WHERE status = 'live' AND match_date <= ?`,
      [cutoff]
    );

    for (const match of matchesToFinish) {
      let result = null;
      if (match.home_score !== null && match.away_score !== null) {
        if (match.home_score > match.away_score) result = 'home_win';
        else if (match.home_score < match.away_score) result = 'away_win';
        else result = 'draw';
      }

      await db.query(
        `UPDATE matches SET status = 'finished', result = ? WHERE id = ?`,
        [result, match.id]
      );
    }

    /* si match fini = calc pts */
    if (matchesToFinish.length > 0) {
      const [pendingPredictions] = await db.query(`
        SELECT p.id, p.user_id, p.stake, p.prediction, m.result
        FROM predictions p
        JOIN matches m ON p.match_id = m.id
        WHERE m.status = 'finished' AND p.status = 'pending'
      `);

      for (const pred of pendingPredictions) {
        if (pred.result !== null && pred.prediction === pred.result) {
          const pointsWon = pred.stake * 2;
          await db.query('UPDATE users SET points = points + ? WHERE id = ?', [pointsWon, pred.user_id]);
          await db.query('UPDATE predictions SET points_won = ?, status = "win" WHERE id = ?', [pointsWon, pred.id]);
        } else {
          await db.query('UPDATE predictions SET points_won = 0, status = "loss" WHERE id = ?', [pred.id]);
        }
      }

      console.log(`[StatusScheduler] ${matchesToFinish.length} match(s) terminé(s) — points calculés`);
    }
    if (startedMatches.affectedRows > 0) {
      console.log(`[StatusScheduler] ${startedMatches.affectedRows} match(s) passé(s) en direct`);
    }
  } catch (err) {
    console.error('[StatusScheduler] Erreur :', err.message);
  }
}

/* message good */
app.listen(PORT, async () => {
  console.log('====================================================');
  console.log(`[BetZone Server] Démarré avec succès !`);
  console.log(`[BetZone Server] API disponible sur : http://localhost:${PORT}`);
  console.log('====================================================');

  /* sync au start */
  await autoSync();

  /* refresh 30 min */
  setInterval(autoSync, SYNC_INTERVAL_MS);
  console.log('[AutoSync] Mise à jour automatique activée (toutes les 30 min)');

  /* verif 60 sec */
  setInterval(autoUpdateMatchStatus, 60 * 1000);
  console.log('[StatusScheduler] Vérification des statuts activée (toutes les 60s)');
});
