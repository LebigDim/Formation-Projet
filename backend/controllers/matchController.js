const db = require('../config/db');
const footballApiService = require('../services/footballApiService');

/**
 * 1. OBTENIR TOUS LES MATCHS (Avec infos équipes domicile & extérieur)
 */
exports.getMatches = async (req, res) => {
  try {
    // Étape A : Vérifier s'il y a déjà des matchs en base de données.
    // Si la table est vide, on déclenche une synchronisation automatique pour peupler l'application.
    const [countCheck] = await db.query('SELECT COUNT(*) as count FROM matches');
    if (countCheck[0].count === 0) {
      console.log('[Match Controller] Base de données vide. Lancement d\'une synchronisation initiale...');
      await footballApiService.syncMatches();
    }

    // Étape B : Récupération des matchs avec les détails des équipes associées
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

/**
 * 2. OBTENIR UN MATCH PAR SON ID (pour la page pronostic)
 */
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

/**
 * 3. DÉCLENCHER UNE SYNCHRONISATION MANUELLE DEPUIS L'API + CALCUL DE POINTS
 */
exports.syncMatches = async (req, res) => {
  try {
    console.log('[Match Controller] Lancement de la synchronisation des matchs et calcul des points...');
    
    // 1. Synchroniser depuis l'API Football (ou Mocks)
    const syncResult = await footballApiService.syncMatches();

    // ┌──────────────────────────────────────────────────────────────────┐
    // │  📸  POWERPOINT — Slide : CALCUL DES POINTS GAGNANTS/PERDANTS  │
    // │  Gagnant → mise × 2 restituée | Perdant → points_won = 0       │
    // └──────────────────────────────────────────────────────────────────┘

    // 2. Lancer le calcul automatique des points pour les pronostics en suspens
    // Requête A : Pour les pronostics GAGNANTS (mise doublée ajoutée au solde)
    // Nous mettons à jour la table 'users' et la table 'predictions' en une seule transaction
    const [winnersUpdate] = await db.query(`
      UPDATE users u
      JOIN predictions p ON u.id = p.user_id
      JOIN matches m ON p.match_id = m.id
      SET 
        u.points = u.points + (p.stake * 2), 
        p.points_won = p.stake * 2, 
        p.status = 'win'
      WHERE m.status = 'finished' 
        AND p.status = 'pending' 
        AND p.prediction = m.result
    `);

    // Requête B : Pour les pronostics PERDANTS (points_won = 0 et status = 'loss')
    // Rappel: les points de mise ont déjà été déduits de la balance de l'utilisateur lors du placement du pari.
    const [losersUpdate] = await db.query(`
      UPDATE predictions p
      JOIN matches m ON p.match_id = m.id
      SET 
        p.points_won = 0, 
        p.status = 'loss'
      WHERE m.status = 'finished' 
        AND p.status = 'pending' 
        AND p.prediction != m.result
    `);

    console.log(`[Match Controller] Calcul des points effectué.`);
    console.log(`- Gagnants mis à jour : ${winnersUpdate.affectedRows}`);
    console.log(`- Perdants mis à jour : ${losersUpdate.affectedRows}`);

    return res.status(200).json({
      success: true,
      message: "Synchronisation et calcul des points terminés avec succès !",
      details: {
        matchesSynced: syncResult.count,
        winnersResolved: winnersUpdate.affectedRows,
        losersResolved: losersUpdate.affectedRows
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
