const db = require('../config/db');

/* enregistrer un pronostic */
exports.placePrediction = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const userId = req.user.id; /* injecté par authMiddleware */
    const { matchId, prediction, stake } = req.body;

    /* valid champ */
    if (!matchId || !prediction || !stake) {
      return res.status(400).json({
        success: false,
        message: "Champs manquants. Veuillez fournir matchId, prediction et stake."
      });
    }

    /* 5 ou 10 pts */
    const allowedStakes = [5, 10];
    if (!allowedStakes.includes(Number(stake))) {
      return res.status(400).json({
        success: false,
        message: "La mise doit être de 5 ou 10 points uniquement."
      });
    }

    /* valid choix */
    const allowedChoices = ['home_win', 'draw', 'away_win'];
    if (!allowedChoices.includes(prediction)) {
      return res.status(400).json({
        success: false,
        message: "Pronostic invalide. Choix possibles : home_win, draw, away_win."
      });
    }

    /* pari = pts enlever */
    
    await connection.beginTransaction();

    /* prends match et verif si prono possible */
    const [matches] = await connection.query(
      'SELECT id, status, match_date FROM matches WHERE id = ?',
      [matchId]
    );

    if (matches.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Match introuvable." });
    }

    const match = matches[0];

    /* empeche le prono si fini ou commence */
    if (match.status !== 'upcoming') {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Impossible de pronostiquer : le match est déjà en cours ou terminé."
      });
    }

    /* verif le match quand il commence */
    const timeLimit = new Date(match.match_date);
    timeLimit.setMinutes(timeLimit.getMinutes() - 5);
    if (new Date() > timeLimit) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Les pronostics sont verrouillés 5 minutes avant le coup d'envoi."
      });
    }

    /* evite doublons */
    const [existing] = await connection.query(
      'SELECT id FROM predictions WHERE user_id = ? AND match_id = ?',
      [userId, matchId]
    );

    if (existing.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Vous avez déjà enregistré un pronostic pour ce match."
      });
    }

    /* solde pour pari */
    const [users] = await connection.query(
      'SELECT points FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Utilisateur introuvable." });
    }

    const userPoints = users[0].points;
    if (userPoints < stake) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: `Points insuffisants. Votre solde : ${userPoints} pts. Mise demandée : ${stake} pts.`
      });
    }

    /* déduit points*/
    await connection.query(
      'UPDATE users SET points = points - ? WHERE id = ?',
      [stake, userId]
    );

    /* enrigstre le prono */
    await connection.query(
      'INSERT INTO predictions (user_id, match_id, prediction, stake, status) VALUES (?, ?, ?, ?, "pending")',
      [userId, matchId, prediction, stake]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Votre pronostic a bien été enregistré !",
      remainingPoints: userPoints - stake
    });

  } catch (error) {
    await connection.rollback();
    console.error("[Prediction Place Error]", error);
    return res.status(500).json({
      success: false,
      message: "Une erreur est survenue lors de l'enregistrement de votre pronostic."
    });
  } finally {
    connection.release();
  }
};

/* historique user prono */
exports.getUserPredictions = async (req, res) => {
  try {
    const userId = req.user.id;

    /* prono détail match */
    const [predictions] = await db.query(`
      SELECT
        p.id as prediction_id,
        p.prediction as user_choice,
        p.stake,
        p.points_won,
        p.status as prediction_status,
        p.created_at as placed_at,
        m.id as match_id,
        m.status as match_status,
        m.home_score,
        m.away_score,
        m.match_date,
        t1.name as home_team_name,
        t1.logo_url as home_team_logo,
        t2.name as away_team_name,
        t2.logo_url as away_team_logo
      FROM predictions p
      JOIN matches m ON p.match_id = m.id
      JOIN teams t1 ON m.home_team_id = t1.id
      JOIN teams t2 ON m.away_team_id = t2.id
      WHERE p.user_id = ?
      ORDER BY p.created_at DESC
    `, [userId]);

    return res.status(200).json({
      success: true,
      count: predictions.length,
      predictions
    });

  } catch (error) {
    console.error("[Prediction GetHistory Error]", error);
    return res.status(500).json({
      success: false,
      message: "Impossible de récupérer l'historique des pronostics."
    });
  }
};
