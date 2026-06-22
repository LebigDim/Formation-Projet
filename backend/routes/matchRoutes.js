const express = require('express');
const router = express.Router();
const matchController = require('../controllers/matchController');

// Récupérer la liste de tous les matchs
// GET /api/matches
router.get('/', matchController.getMatches);

// Récupérer un seul match par son ID (utilisé par la page pronostic)
// GET /api/matches/:id
router.get('/:id', matchController.getMatchById);

// Forcer la synchronisation des matchs et le calcul automatique des points
// POST /api/matches/sync
router.post('/sync', matchController.syncMatches);

module.exports = router;
