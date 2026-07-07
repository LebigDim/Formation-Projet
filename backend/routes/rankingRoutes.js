const express = require('express');
const router = express.Router();
const rankingController = require('../controllers/rankingcontroller');

/* Classment des users 
 GET /api/rankings */
router.get('/', rankingController.getRankings);

module.exports = router;
