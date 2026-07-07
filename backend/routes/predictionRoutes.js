const express = require('express');
const router = express.Router();
const predictionController = require('../controllers/predictioncontroller');
const authMiddleware = require('../middlewares/authmiddleware');

/* prono sur un match 
POST /api/predictions */
router.post('/', authMiddleware, predictionController.placePrediction);

/* pronostic user
GET /api/predictions/me */
router.get('/me', authMiddleware, predictionController.getUserPredictions);

module.exports = router;
