const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const adminMiddleware = require('../middlewares/adminMiddleware');

// Toutes les routes admin sont protégées par adminMiddleware
router.use(adminMiddleware);

// GET /api/admin/stats — Statistiques globales
router.get('/stats', adminController.getStats);

// GET /api/admin/users — Liste des utilisateurs
router.get('/users', adminController.getUsers);

// DELETE /api/admin/users/:id — Supprimer un utilisateur
router.delete('/users/:id', adminController.deleteUser);

// GET /api/admin/matches — Liste des matchs
router.get('/matches', adminController.getMatches);

// PUT /api/admin/matches/:id — Mettre à jour le résultat d'un match
router.put('/matches/:id', adminController.updateMatchResult);

// GET /api/admin/predictions — Liste de tous les pronostics
router.get('/predictions', adminController.getPredictions);

module.exports = router;
