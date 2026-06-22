const jwt = require('jsonwebtoken');
require('dotenv').config();

module.exports = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Accès refusé. Aucun token fourni."
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'super_secret_key_betzone_12345');
    req.user = decoded;

    if (!decoded.is_admin) {
      return res.status(403).json({
        success: false,
        message: "Accès refusé. Droits administrateur requis."
      });
    }

    next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: "Session expirée ou token invalide."
    });
  }
};
