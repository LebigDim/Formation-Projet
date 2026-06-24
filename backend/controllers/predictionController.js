const db = require('../config/db');

/**
 * 1. ENREGISTRER UN NOUVEAU PRONOSTIC
 */
exports.placePrediction = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const userId = req.user.id; // Injecté par authMiddleware
    const { matchId, prediction, stake } = req.body;

    // Validation des données entrantes
    if (!matchId || !prediction || !stake) {
      return res.status(400).json({ 
        success: false, 
        message: "Champs manquants. Veuillez fournir matchId, prediction et stake." 
      });
    }

    // Validation de la mise (5 ou 10 points)
    const allowedStakes = [5, 10];
    if (!allowedStakes.includes(Number(stake))) {
      return res.status(400).json({ 
        success: false, 
        message: "La mise doit être de 5 ou 10 points uniquement." 
      });
    }

    // Validation du choix de pronostic
    const allowedChoices = ['home_win', 'draw', 'away_win'];
    if (!allowedChoices.includes(prediction)) {
      return res.status(400).json({ 
        success: false, 
        message: "Pronostic invalide. Choix possibles : home_win, draw, away_win." 
      });
    }

    // ┌──────────────────────────────────────────────────────────────────┐
    // │  📸  POWERPOINT — Slide : LOGIQUE MÉTIER DES PARIS             │
    // │  Transaction atomique : vérif solde → déduction → enregistrement│
    // └──────────────────────────────────────────────────────────────────┘

    // Démarrer une transaction MySQL pour garantir la cohérence
    // (Déduction des points utilisateur + Insertion du pronostic)
    await connection.beginTransaction();

    // 1. Récupérer les informations du match et vérifier s'il est pronosticable
    const [matches] = await connection.query(
      'SELECT id, status, match_date FROM matches WHERE id = ?',
      [matchId]
    );

    if (matches.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: "Match introuvable." });
    }

    const match = matches[0];

    // Sécurité: Empêcher de pronostiquer si le match a commencé ou est fini
    if (match.status !== 'upcoming') {
      await connection.rollback();
      return res.status(400).json({ 
        success: false, 
        message: "Impossible de pronostiquer : le match est déjà en cours ou terminé." 
      });
    }

    // Vérifier si le match commence dans moins de 5 minutes
    const timeLimit = new Date(match.match_date);
    timeLimit.setMinutes(timeLimit.getMinutes() - 5);
    if (new Date() > timeLimit) {
      await connection.rollback();
      return res.status(400).json({
        success: false,
        message: "Les pronostics sont verrouillés 5 minutes avant le coup d'envoi."
      });
    }

    // 2. Vérifier si l'utilisateur a déjà pronostiqué ce match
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

    // 3. Vérifier le solde de points de l'utilisateur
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

    // 4. Déduire les points de l'utilisateur
    await connection.query(
      'UPDATE users SET points = points - ? WHERE id = ?',
      [stake, userId]
    );

    // 5. Enregistrer le pronostic
    await connection.query(
      'INSERT INTO predictions (user_id, match_id, prediction, stake, status) VALUES (?, ?, ?, ?, "pending")',
      [userId, matchId, prediction, stake]
    );

    // Valider la transaction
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

/**
 * 2. OBTENIR L'HISTORIQUE DES PRONOSTICS DE L'UTILISATEUR CONNECTÉ
 */
exports.getUserPredictions = async (req, res) => {
  try {
    const userId = req.user.id;

    // Récupérer les pronostics joints aux détails des matchs et des équipes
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
