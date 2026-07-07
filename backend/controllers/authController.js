/* controller d'authentification : inscription, connexion, profil */

const db      = require('../config/db');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
require('dotenv').config();

const JWT_SECRET     = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

/* genere un token jwt signé pour un user */
const generateToken = (user) => {
  return jwt.sign(
    {
      id:       user.id,
      username: user.username,
      email:    user.email,
      is_admin: user.is_admin || false
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/* inscription - POST /api/auth/register */
exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    /* validation : tous les champs sont obligatoires */
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Veuillez remplir tous les champs obligatoires (Pseudo, Email, Mot de passe)."
      });
    }

    /* verif que le pseudo/email n'est pas deja pris */
    const [existingUsers] = await db.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );

    if (existingUsers.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Ce pseudo ou cet email est déjà utilisé."
      });
    }

    /* hashage du mot de passe avant stockage en bdd */
    const salt           = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    /* insertion avec 340 points de depart */
    const [result] = await db.query(
      'INSERT INTO users (username, email, password, points) VALUES (?, ?, ?, 340)',
      [username, email, hashedPassword]
    );

    const newUser = {
      id:     result.insertId,
      username,
      email,
      points: 340
    };

    /* connexion automatique apres l'inscription */
    const token = generateToken(newUser);

    return res.status(201).json({
      success: true,
      message: "Inscription réussie !",
      token,
      user: newUser
    });

  } catch (error) {
    console.error("[Auth Register Error]", error);
    return res.status(500).json({
      success: false,
      message: "Une erreur est survenue lors de l'inscription."
    });
  }
};

/* connexion - POST /api/auth/login */
exports.login = async (req, res) => {
  try {
    const { loginIdentifier, password } = req.body;

    if (!loginIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Veuillez saisir votre identifiant (pseudo ou email) et votre mot de passe."
      });
    }

    /* recherche par email ou pseudo */
    const [users] = await db.query(
      'SELECT * FROM users WHERE email = ? OR username = ?',
      [loginIdentifier, loginIdentifier]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Identifiants incorrects (pseudo/email introuvable)."
      });
    }

    const user = users[0];

    /* compare le mot de passe fourni avec le hash stocké en bdd */
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Identifiants incorrects (mot de passe erroné)."
      });
    }

    const token = generateToken(user);

    /* le mot de passe ne doit jamais etre renvoyé au client */
    delete user.password;

    return res.status(200).json({
      success: true,
      message: "Connexion réussie !",
      token,
      user
    });

  } catch (error) {
    console.error("[Auth Login Error]", error);
    return res.status(500).json({
      success: false,
      message: "Une erreur est survenue lors de la connexion."
    });
  }
};

/* profil - GET /api/auth/profile (route protegée par authMiddleware) */
exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id; // injecté par authMiddleware

    const [users] = await db.query(
      'SELECT id, username, email, points, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "Utilisateur non trouvé." });
    }

    const user = users[0];

    /* calcul des stats de pronostics */
    const [predictionsCount] = await db.query(
      'SELECT COUNT(*) as total FROM predictions WHERE user_id = ?',
      [userId]
    );
    const [winsCount] = await db.query(
      'SELECT COUNT(*) as wins FROM predictions WHERE user_id = ? AND status = "win"',
      [userId]
    );

    const totalPlayed  = predictionsCount[0].total || 0;
    const totalWins    = winsCount[0].wins || 0;
    const successRate  = totalPlayed > 0 ? Math.round((totalWins / totalPlayed) * 100) : 0;

    return res.status(200).json({
      success: true,
      user: {
        ...user,
        stats: { totalPlayed, totalWins, successRate }
      }
    });

  } catch (error) {
    console.error("[Auth GetProfile Error]", error);
    return res.status(500).json({
      success: false,
      message: "Impossible de récupérer les statistiques du profil."
    });
  }
};
