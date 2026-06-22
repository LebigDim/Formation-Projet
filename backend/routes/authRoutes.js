const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middlewares/authMiddleware');

// Route d'inscription
// POST /api/auth/register
router.post('/register', authController.register);

// Route de connexion
// POST /api/auth/login
router.post('/login', authController.login);

// Route pour obtenir les informations et statistiques de l'utilisateur connecté
// GET /api/auth/me
router.get('/me', authMiddleware, authController.getProfile);

module.exports = router;
