const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// Portée globale pour la signature des JWT
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_betzone_12345';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

/**
 * Génère un token JWT pour l'utilisateur
 */
const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, username: user.username, email: user.email, is_admin: user.is_admin || false },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/**
 * 1. INSCRIPTION D'UN NOUVEL UTILISATEUR
 */
exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Validation basique
    if (!username || !email || !password) {
      return res.status(400).json({ 
        success: false, 
        message: "Veuillez remplir tous les champs obligatoires (Pseudo, Email, Mot de passe)." 
      });
    }

    // Vérifier si l'utilisateur ou l'email existe déjà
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

    // ┌─────────────────────────────────────────────────────────────┐
    // │  📸  POWERPOINT — Slide : SÉCURITÉ                         │
    // │  Hachage bcrypt du mot de passe + Génération du token JWT  │
    // └─────────────────────────────────────────────────────────────┘

    // Hachage du mot de passe pour la sécurité
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insertion dans la base de données (points initiaux = 340 par défaut)
    const [result] = await db.query(
      'INSERT INTO users (username, email, password, points) VALUES (?, ?, ?, 340)',
      [username, email, hashedPassword]
    );

    const newUser = {
      id: result.insertId,
      username,
      email,
      points: 340
    };

    // Génération du token pour connexion automatique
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

/**
 * 2. CONNEXION DE L'UTILISATEUR
 */
exports.login = async (req, res) => {
  try {
    const { loginIdentifier, password } = req.body; // loginIdentifier peut être le pseudo OU l'email

    if (!loginIdentifier || !password) {
      return res.status(400).json({ 
        success: false, 
        message: "Veuillez saisir votre identifiant (pseudo ou email) et votre mot de passe." 
      });
    }

    // Recherche de l'utilisateur par email ou pseudo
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

    // Vérification du mot de passe
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ 
        success: false, 
        message: "Identifiants incorrects (mot de passe erroné)." 
      });
    }

    // Création du token JWT
    const token = generateToken(user);

    // Supprimer le mot de passe de l'objet de réponse par sécurité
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

/**
 * 3. OBTENIR LE PROFIL ET LES STATISTIQUES DYNAMIQUES
 */
exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id; // Injecté par authMiddleware

    // 1. Récupérer les infos de l'utilisateur
    const [users] = await db.query(
      'SELECT id, username, email, points, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "Utilisateur non trouvé." });
    }

    const user = users[0];

    // 2. Récupérer les statistiques de pronostics
    const [predictionsCount] = await db.query(
      'SELECT COUNT(*) as total FROM predictions WHERE user_id = ?',
      [userId]
    );
    const [winsCount] = await db.query(
      'SELECT COUNT(*) as wins FROM predictions WHERE user_id = ? AND status = "win"',
      [userId]
    );

    const totalPlayed = predictionsCount[0].total || 0;
    const totalWins = winsCount[0].wins || 0;
    
    // Calcul du taux de réussite (ex: 68%)
    const successRate = totalPlayed > 0 ? Math.round((totalWins / totalPlayed) * 100) : 0;

    return res.status(200).json({
      success: true,
      user: {
        ...user,
        stats: {
          totalPlayed,
          totalWins,
          successRate
        }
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
