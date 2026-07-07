const db = require('../config/db');
const footballApiService = require('../services/footballapiservice');

/* liste des matchs */
exports.getMatches = async (req, res) => {
  try {
    /* si la table est vide, on lance une synchro initiale */
    const [countCheck] = await db.query('SELECT COUNT(*) as count FROM matches');
    if (countCheck[0].count === 0) {
      console.log('[Match Controller] Base de données vide. Lancement d\'une synchronisation initiale...');
      await footballApiService.syncMatches();
    }

    /* recupere les matchs avec les details des equipes */
    const [matches] = await db.query(`
      SELECT 
        m.id, 
        m.api_id, 
        m.home_score, 
        m.away_score, 
        m.status, 
        m.match_date, 
        m.result,
        t1.name as home_team_name,
        t1.logo_url as home_team_logo,
        t1.api_id as home_team_api_id,
        t2.name as away_team_name,
        t2.logo_url as away_team_logo,
        t2.api_id as away_team_api_id
      FROM matches m
      JOIN teams t1 ON m.home_team_id = t1.id
      JOIN teams t2 ON m.away_team_id = t2.id
      ORDER BY m.match_date ASC
    `);

    return res.status(200).json({
      success: true,
      count: matches.length,
      matches
    });

  } catch (error) {
    console.error('[Match Controller Error]', error);
    return res.status(500).json({ 
      success: false, 
      message: "Une erreur est survenue lors de la récupération des matchs." 
    });
  }
};

/*  match par id */
exports.getMatchById = async (req, res) => {
  try {
    const matchId = req.params.id;

    const [matches] = await db.query(`
      SELECT
        m.id, m.api_id, m.home_score, m.away_score, m.status, m.match_date, m.result,
        t1.name as home_team_name, t1.logo_url as home_team_logo,
        t2.name as away_team_name, t2.logo_url as away_team_logo
      FROM matches m
      JOIN teams t1 ON m.home_team_id = t1.id
      JOIN teams t2 ON m.away_team_id = t2.id
      WHERE m.id = ?
    `, [matchId]);

    if (matches.length === 0) {
      return res.status(404).json({ success: false, message: "Match introuvable." });
    }

    return res.status(200).json({ success: true, match: matches[0] });

  } catch (error) {
    console.error('[Match Controller GetById Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la récupération du match." });
  }
};

/* synchro des matchs + calcul des points */
exports.syncMatches = async (req, res) => {
  try {
    console.log('[Match Controller] Lancement de la synchronisation des matchs et calcul des points...');

    const syncResult = await footballApiService.syncMatches();
    const [pendingPredictions] = await db.query(`
      SELECT p.id, p.user_id, p.stake, p.prediction, m.result
      FROM predictions p
      JOIN matches m ON p.match_id = m.id
      WHERE m.status = 'finished' AND p.status = 'pending'
    `);

    let winnersCount = 0;
    let losersCount = 0;

    for (const pred of pendingPredictions) {
      if (pred.prediction === pred.result) {
        const pointsWon = pred.stake * 2;
        await db.query('UPDATE users SET points = points + ? WHERE id = ?', [pointsWon, pred.user_id]);
        await db.query('UPDATE predictions SET points_won = ?, status = "win" WHERE id = ?', [pointsWon, pred.id]);
        winnersCount++;
      } else {
        await db.query('UPDATE predictions SET points_won = 0, status = "loss" WHERE id = ?', [pred.id]);
        losersCount++;
      }
    }

    console.log(`[Match Controller] Calcul des points effectué.`);
    console.log(`- Gagnants mis à jour : ${winnersCount}`);
    console.log(`- Perdants mis à jour : ${losersCount}`);

    return res.status(200).json({
      success: true,
      message: "Synchronisation et calcul des points terminés avec succès !",
      details: {
        matchesSynced: syncResult.count,
        winnersResolved: winnersCount,
        losersResolved: losersCount
      }
    });

  } catch (error) {
    console.error('[Match Controller Sync Error]', error);
    return res.status(500).json({ 
      success: false, 
      message: "Une erreur est survenue lors de la synchronisation des matchs et du calcul des points." 
    });
  }
};
