/* middleware qui verifie jwt avant les routes proteger */

const jwt = require('jsonwebtoken');
require('dotenv').config();

module.exports = (req, res, next) => {

  /* recupere le token dans le header authorization: bearer <token> */
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  /* pas de token = pas connecte */
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Accès refusé. Aucun token d'authentification fourni."
    });
  }

  try {

    /* verifie la signature et l'expiration du token */
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    /* on attache les infos user a req pour les controllers suivants */
    req.user = decoded;

    next();

  } catch (error) {

    /* token invalide, expiré ou modifié */
    return res.status(403).json({
      success: false,
      message: "Session expirée ou token invalide. Veuillez vous reconnecter."
    });
  }
};
