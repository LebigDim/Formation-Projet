const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Middleware d'authentification JWT.
 * Vérifie la validité du token JWT transmis dans les en-têtes (headers) de la requête.
 */
module.exports = (req, res, next) => {
  // Récupérer le header Authorization
  const authHeader = req.headers['authorization'];
  
  // Le token est généralement transmis sous la forme "Bearer <TOKEN>"
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: "Accès refusé. Aucun token d'authentification fourni." 
    });
  }

  try {
    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_key_betzone_12345');
    
    // Attacher les informations de l'utilisateur décodé à l'objet request
    req.user = decoded; 
    
    // Passer au middleware ou contrôleur suivant
    next();
  } catch (error) {
    return res.status(403).json({ 
      success: false, 
      message: "Session expirée ou token invalide. Veuillez vous reconnecter." 
    });
  }
};
