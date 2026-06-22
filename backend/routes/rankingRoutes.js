const express = require('express');
const router = express.Router();
const rankingController = require('../controllers/rankingController');

// Récupérer le classement général des utilisateurs
// GET /api/rankings
router.get('/', rankingController.getRankings);

module.exports = router;
