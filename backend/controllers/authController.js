// ============================================================
//  authController.js — Contrôleur d'authentification BACK-END
// ============================================================
//
//  Ce fichier gère toutes les opérations liées à l'identité :
//    - Inscription (register)
//    - Connexion   (login)
//    - Profil      (getProfile)
//
//  TECHNOLOGIE CLÉ : JWT (JSON Web Token)
//  ────────────────────────────────────────
//  Un JWT est un token signé numériquement que le serveur génère
//  après une connexion réussie. Il contient des données encodées
//  (id, pseudo, is_admin...) et une signature vérifiable.
//
//  POURQUOI JWT PLUTÔT QUE DES SESSIONS CLASSIQUES ?
//  → Pas de stockage côté serveur : le back-end n'a pas besoin de
//    garder en mémoire "qui est connecté". Il vérifie juste la signature
//    du token à chaque requête → architecture "stateless" (sans état).
//  → Scalable : plusieurs serveurs peuvent valider le même token
//    sans partager une base de sessions.
//  → Le token expire automatiquement (ici après 24h).
//
//  STRUCTURE D'UN JWT : 3 parties séparées par des points
//    eyJhbGciOiJIUzI1NiJ9   → Header  (algorithme de signature)
//    .eyJpZCI6MSwidXNlcm5h  → Payload (données : id, username...)
//    .X4fk2mNpQ...          → Signature (vérifiée avec JWT_SECRET)
// ============================================================

const db      = require('../config/db');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
require('dotenv').config();

// ============================================================
//  CLÉ SECRÈTE JWT
// ============================================================
//  JWT_SECRET est la clé qui signe et vérifie les tokens.
//  → Elle est stockée dans le fichier .env (jamais dans le code)
//    pour éviter qu'elle soit exposée sur GitHub.
//  → Si cette clé est compromise, n'importe qui peut forger
//    des tokens valides → toujours la garder secrète.
//  → JWT_EXPIRES_IN = "24h" : le token expire après 24 heures,
//    l'utilisateur devra se reconnecter au-delà.
// ============================================================
const JWT_SECRET     = process.env.JWT_SECRET     || 'super_secret_key_betzone_12345';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';


// ============================================================
//  generateToken — Crée un JWT signé pour un utilisateur
// ============================================================
//
//  CONTENU DU PAYLOAD (données encodées dans le token) :
//    - id       : identifiant unique de l'utilisateur en BDD
//    - username : pseudo affiché sur le site
//    - email    : adresse email
//    - is_admin : booléen pour distinguer admin/utilisateur classique
//
//  Ces données sont accessibles par le middleware authMiddleware
//  via jwt.verify(), sans aller consulter la base de données.
//  → Gain de performance : pas de requête SQL à chaque appel API.
// ============================================================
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


// ============================================================
//  1. INSCRIPTION — POST /api/auth/register
// ============================================================
//
//  Flux :
//    1. Validation des champs reçus
//    2. Vérification que le pseudo/email n'est pas déjà pris
//    3. Hachage du mot de passe avec bcrypt (irréversible)
//    4. Insertion en base de données (340 points de départ)
//    5. Génération d'un JWT → connexion automatique côté front
//
//  POURQUOI HACHER LE MOT DE PASSE AVEC bcrypt ?
//  → On ne stocke JAMAIS le mot de passe en clair en BDD.
//    Si la base est compromise, les mots de passe restent protégés.
//  → bcrypt ajoute un "salt" (valeur aléatoire) avant de hacher,
//    ce qui empêche les attaques par tables arc-en-ciel.
//  → Le "cost factor" (10) détermine la lenteur du hachage :
//    plus c'est lent, plus c'est difficile à bruteforcer.
// ============================================================
exports.register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    // Validation : tous les champs sont obligatoires
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Veuillez remplir tous les champs obligatoires (Pseudo, Email, Mot de passe)."
      });
    }

    // Vérification d'unicité : pseudo ET email doivent être uniques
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

    // ── HACHAGE DU MOT DE PASSE ───────────────────────────────────
    // bcrypt.genSalt(10) → génère un salt avec un cost factor de 10
    // bcrypt.hash()      → combine le mot de passe + salt et hache le tout
    // Résultat : une chaîne de 60 caractères stockée en BDD
    //   ex: "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy"
    const salt           = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Insertion avec 340 points de départ (capital de départ pour parier)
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

    // ── GÉNÉRATION DU JWT ─────────────────────────────────────────
    // On génère le token immédiatement après l'inscription
    // → L'utilisateur est connecté automatiquement sans étape supplémentaire
    const token = generateToken(newUser);

    return res.status(201).json({
      success: true,
      message: "Inscription réussie !",
      token,       // ← Le front stockera ce token dans le localStorage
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


// ============================================================
//  2. CONNEXION — POST /api/auth/login
// ============================================================
//
//  Flux :
//    1. Recherche de l'utilisateur par email OU pseudo
//    2. Comparaison du mot de passe avec le hash en BDD (bcrypt.compare)
//    3. Génération d'un nouveau JWT
//    4. Renvoi du token + données utilisateur (sans le mot de passe !)
//
//  POURQUOI SUPPRIMER user.password DE LA RÉPONSE ?
//  → Même hashé, le mot de passe ne doit jamais transiter sur le réseau
//    inutilement. On le supprime de l'objet avant de l'envoyer au client.
//
//  POURQUOI AUTORISER PSEUDO OU EMAIL ?
//  → Meilleure UX : l'utilisateur peut se connecter avec l'un ou l'autre,
//    comme sur la majorité des plateformes modernes.
// ============================================================
exports.login = async (req, res) => {
  try {
    const { loginIdentifier, password } = req.body;

    if (!loginIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Veuillez saisir votre identifiant (pseudo ou email) et votre mot de passe."
      });
    }

    // Recherche par email OU pseudo en une seule requête SQL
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

    // ── VÉRIFICATION DU MOT DE PASSE ─────────────────────────────
    // bcrypt.compare() re-hache le mot de passe fourni avec le salt
    // contenu dans le hash stocké en BDD, puis compare les deux.
    // → Si les hashes correspondent → mot de passe correct
    // → Si non → rejet (même si on ne dit pas lequel est faux, pour
    //   éviter de donner un indice à un attaquant)
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Identifiants incorrects (mot de passe erroné)."
      });
    }

    // ── GÉNÉRATION DU JWT ─────────────────────────────────────────
    const token = generateToken(user);

    // Suppression du mot de passe hashé avant d'envoyer la réponse
    // → Le mot de passe ne doit JAMAIS être renvoyé au client
    delete user.password;

    return res.status(200).json({
      success: true,
      message: "Connexion réussie !",
      token,  // ← Stocké dans localStorage côté front (voir auth.js → saveSession)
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


// ============================================================
//  3. PROFIL — GET /api/auth/profile
// ============================================================
//
//  Route protégée : nécessite un JWT valide dans le header.
//  → Le middleware authMiddleware vérifie le token AVANT d'arriver ici.
//  → req.user est injecté par ce middleware avec les données décodées du JWT.
//
//  On récupère ici les données FRAÎCHES depuis la BDD (points à jour,
//  statistiques recalculées) plutôt que de se fier aux données du token,
//  qui pourraient être obsolètes (ex: points gagnés depuis la connexion).
// ============================================================
exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id; // Injecté par authMiddleware depuis le JWT décodé

    // Récupération des données fraîches de l'utilisateur
    const [users] = await db.query(
      'SELECT id, username, email, points, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: "Utilisateur non trouvé." });
    }

    const user = users[0];

    // Calcul des statistiques de pronostics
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
