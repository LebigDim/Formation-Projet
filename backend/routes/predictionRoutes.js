const express = require('express');
const router = express.Router();
const predictionController = require('../controllers/predictionController');
const authMiddleware = require('../middlewares/authMiddleware');

// Placer un pronostic sur un match
// POST /api/predictions
router.post('/', authMiddleware, predictionController.placePrediction);

// Récupérer l'historique des pronostics de l'utilisateur connecté
// GET /api/predictions/me
router.get('/me', authMiddleware, predictionController.getUserPredictions);

module.exports = router;
