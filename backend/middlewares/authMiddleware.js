// ============================================================
//  authMiddleware.js — Middleware d'authentification JWT
// ============================================================
//
//  Ce fichier est un "garde-barrière" placé devant toutes les
//  routes qui nécessitent d'être connecté (profil, pronostics...).
//
//  COMMENT ÇA FONCTIONNE ?
//  → Chaque requête HTTP envoyée par le front-end contient un
//    header "Authorization: Bearer <token>".
//  → Ce middleware intercepte la requête, extrait le token,
//    vérifie sa signature avec JWT_SECRET, puis laisse passer
//    ou bloque la requête selon le résultat.
//
//  POURQUOI UN MIDDLEWARE ET PAS UNE VÉRIFICATION DANS CHAQUE ROUTE ?
//  → Évite la duplication de code : on branche ce middleware
//    une seule fois sur un groupe de routes, et toutes les routes
//    du groupe sont automatiquement protégées.
//  → Si la logique de vérification change, on ne modifie qu'un
//    seul endroit.
// ============================================================

const jwt = require('jsonwebtoken');
require('dotenv').config();


// ┌──────────────────────────────────────────────────────────────────┐
// │  📸  POWERPOINT — Slide : MIDDLEWARE D'AUTHENTIFICATION JWT      │
// │  Screenshotter ce fichier entier pour expliquer la sécurité      │
// │  des routes protégées côté back-end.                             │
// └──────────────────────────────────────────────────────────────────┘

module.exports = (req, res, next) => {

  // ── ÉTAPE 1 : Extraction du token depuis le header ──────────────
  //
  //  Le front-end envoie le token dans chaque requête sous ce format :
  //    Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJpZCI6...
  //
  //  On récupère d'abord le header complet, puis on coupe la chaîne
  //  sur l'espace pour ne garder que la partie token (index [1]).
  //  Si le header est absent, `token` vaut undefined → accès refusé.
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  // ── ÉTAPE 2 : Vérification de la présence du token ──────────────
  //
  //  Si aucun token n'est fourni → 401 Unauthorized.
  //  401 signifie "non authentifié" : l'identité de l'utilisateur
  //  est inconnue, il doit se connecter pour obtenir un token.
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Accès refusé. Aucun token d'authentification fourni."
    });
  }

  try {

    // ── ÉTAPE 3 : Vérification de la signature JWT ─────────────────
    //
    //  jwt.verify() fait deux choses simultanément :
    //    1. Vérifie que la signature du token correspond à JWT_SECRET
    //       → Empêche qu'un token forgé/modifié soit accepté
    //    2. Vérifie que le token n'est pas expiré (exp claim)
    //       → Le token expire après 24h (configuré dans authController)
    //
    //  Si l'une des deux vérifications échoue → exception catchée en bas.
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    // ── ÉTAPE 4 : Injection des données utilisateur ─────────────────
    //
    //  On attache les données décodées du token à l'objet `req`.
    //  Tous les contrôleurs suivants y auront accès via req.user :
    //    req.user.id       → identifiant en BDD
    //    req.user.username → pseudo
    //    req.user.is_admin → booléen admin/utilisateur classique
    //
    //  AVANTAGE : pas de requête SQL supplémentaire pour savoir
    //  qui fait la requête — tout est déjà dans le token.
    req.user = decoded;

    // Laisse passer la requête vers le contrôleur suivant
    next();

  } catch (error) {

    // ── ÉTAPE 5 : Rejet si token invalide ou expiré ─────────────────
    //
    //  403 Forbidden : l'identité est connue mais refusée.
    //  Causes possibles :
    //    → Token expiré (après 24h de connexion)
    //    → Token falsifié (signature incorrecte)
    //    → Token malformé (chaîne corrompue)
    return res.status(403).json({
      success: false,
      message: "Session expirée ou token invalide. Veuillez vous reconnecter."
    });
  }
};
