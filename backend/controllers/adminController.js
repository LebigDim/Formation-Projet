const db = require('../config/db');

/**
 * 1. STATS GLOBALES DU DASHBOARD ADMIN
 */
exports.getStats = async (req, res) => {
  try {
    const [[{ totalUsers }]] = await db.query('SELECT COUNT(*) as totalUsers FROM users WHERE is_admin = 0');
    const [[{ totalMatches }]] = await db.query('SELECT COUNT(*) as totalMatches FROM matches');
    const [[{ totalPredictions }]] = await db.query('SELECT COUNT(*) as totalPredictions FROM predictions');
    const [[{ pendingPredictions }]] = await db.query('SELECT COUNT(*) as pendingPredictions FROM predictions WHERE status = "pending"');

    return res.status(200).json({
      success: true,
      stats: { totalUsers, totalMatches, totalPredictions, pendingPredictions }
    });
  } catch (error) {
    console.error('[Admin getStats Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la récupération des statistiques." });
  }
};

/**
 * 2. LISTE DE TOUS LES UTILISATEURS
 */
exports.getUsers = async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT u.id, u.username, u.email, u.points, u.is_admin, u.created_at,
        COUNT(p.id) as total_predictions,
        SUM(CASE WHEN p.status = 'win' THEN 1 ELSE 0 END) as total_wins
      FROM users u
      LEFT JOIN predictions p ON u.id = p.user_id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    return res.status(200).json({ success: true, count: users.length, users });
  } catch (error) {
    console.error('[Admin getUsers Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la récupération des utilisateurs." });
  }
};

/**
 * 3. SUPPRIMER UN UTILISATEUR
 */
exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    const [users] = await db.query('SELECT id, is_admin FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "Utilisateur introuvable." });
    }
    if (users[0].is_admin) {
      return res.status(400).json({ success: false, message: "Impossible de supprimer un compte administrateur." });
    }

    await db.query('DELETE FROM users WHERE id = ?', [userId]);

    return res.status(200).json({ success: true, message: "Utilisateur supprimé avec succès." });
  } catch (error) {
    console.error('[Admin deleteUser Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la suppression." });
  }
};

/**
 * 4. LISTE DE TOUS LES MATCHS (vue admin)
 */
exports.getMatches = async (req, res) => {
  try {
    const [matches] = await db.query(`
      SELECT m.id, m.home_score, m.away_score, m.status, m.match_date, m.result,
        t1.name as home_team_name, t2.name as away_team_name
      FROM matches m
      JOIN teams t1 ON m.home_team_id = t1.id
      JOIN teams t2 ON m.away_team_id = t2.id
      ORDER BY m.match_date DESC
    `);

    return res.status(200).json({ success: true, count: matches.length, matches });
  } catch (error) {
    console.error('[Admin getMatches Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la récupération des matchs." });
  }
};

/**
 * 5. METTRE À JOUR LE RÉSULTAT D'UN MATCH + CALCUL DES POINTS
 */
exports.updateMatchResult = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const matchId = req.params.id;
    const { home_score, away_score } = req.body;

    if (home_score === undefined || away_score === undefined) {
      return res.status(400).json({ success: false, message: "home_score et away_score sont requis." });
    }

    const [matches] = await connection.query('SELECT id FROM matches WHERE id = ?', [matchId]);
    if (matches.length === 0) {
      return res.status(404).json({ success: false, message: "Match introuvable." });
    }

    // Déterminer le résultat
    let result;
    if (Number(home_score) > Number(away_score)) result = 'home_win';
    else if (Number(home_score) < Number(away_score)) result = 'away_win';
    else result = 'draw';

    await connection.beginTransaction();

    // Mettre à jour le match
    await connection.query(
      'UPDATE matches SET home_score = ?, away_score = ?, result = ?, status = "finished" WHERE id = ?',
      [home_score, away_score, result, matchId]
    );

    // Calculer les points pour les gagnants
    await connection.query(`
      UPDATE users u
      JOIN predictions p ON u.id = p.user_id
      SET u.points = u.points + (p.stake * 2), p.points_won = p.stake * 2, p.status = 'win'
      WHERE p.match_id = ? AND p.status = 'pending' AND p.prediction = ?
    `, [matchId, result]);

    // Marquer les perdants
    await connection.query(`
      UPDATE predictions SET points_won = 0, status = 'loss'
      WHERE match_id = ? AND status = 'pending'
    `, [matchId]);

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: `Résultat enregistré : ${home_score} - ${away_score} (${result}). Points calculés.`
    });
  } catch (error) {
    await connection.rollback();
    console.error('[Admin updateMatchResult Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la mise à jour du match." });
  } finally {
    connection.release();
  }
};

/**
 * 6. LISTE DE TOUS LES PRONOSTICS
 */
exports.getPredictions = async (req, res) => {
  try {
    const [predictions] = await db.query(`
      SELECT p.id, p.prediction, p.stake, p.points_won, p.status, p.created_at,
        u.username,
        t1.name as home_team_name, t2.name as away_team_name,
        m.match_date, m.status as match_status
      FROM predictions p
      JOIN users u ON p.user_id = u.id
      JOIN matches m ON p.match_id = m.id
      JOIN teams t1 ON m.home_team_id = t1.id
      JOIN teams t2 ON m.away_team_id = t2.id
      ORDER BY p.created_at DESC
    `);

    return res.status(200).json({ success: true, count: predictions.length, predictions });
  } catch (error) {
    console.error('[Admin getPredictions Error]', error);
    return res.status(500).json({ success: false, message: "Erreur lors de la récupération des pronostics." });
  }
};
