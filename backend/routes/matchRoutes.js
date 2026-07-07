const express = require('express');
const router = express.Router();
const matchController = require('../controllers/matchcontroller');

/* list match 
GET /api/matches */
router.get('/', matchController.getMatches);

/* 1 match par id
GET /api/matches/:id */
router.get('/:id', matchController.getMatchById);

/* syncro et calcule points
POST /api/matches/sync */
router.post('/sync', matchController.syncMatches);

module.exports = router;
