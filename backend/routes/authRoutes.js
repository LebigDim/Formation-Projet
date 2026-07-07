const express = require('express');
const router = express.Router();
const authController = require('../controllers/authcontroller');
const authMiddleware = require('../middlewares/authmiddleware');

/* route inscript 
POST /api/auth/register */
router.post('/register', authController.register);

/* route connection
POST /api/auth/login */
router.post('/login', authController.login);

/* route pour info si user = co 
GET /api/auth/me */
router.get('/me', authMiddleware, authController.getProfile);

module.exports = router;
