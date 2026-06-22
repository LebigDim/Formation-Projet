-- =====================================================================
-- SCRIPT DE CRÉATION DE LA BASE DE DONNÉES - BETZONE
-- Projet de Formation - Express & MySQL
-- =====================================================================

-- Création de la base de données
CREATE DATABASE IF NOT EXISTS `betzone`
  DEFAULT CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE `betzone`;

-- ---------------------------------------------------------------------
-- 1. TABLE: USERS (Utilisateurs / Joueurs)
-- ---------------------------------------------------------------------
-- Stocke les informations de connexion, la balance de points et le profil.
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(100) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL, -- Mot de passe qui sera haché avec bcrypt
  `points` INT DEFAULT 340,         -- Solde de points initial (340 pts comme dans la maquette)
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. TABLE: TEAMS (Équipes)
-- ---------------------------------------------------------------------
-- Enregistre les clubs de Ligue 1 avec leur logo.
CREATE TABLE IF NOT EXISTS `teams` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL,
  `logo_url` VARCHAR(255) NULL,
  `api_id` INT UNIQUE NULL           -- ID unique de l'API externe (pour les synchronisations)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. TABLE: MATCHES (Matchs)
-- ---------------------------------------------------------------------
-- Gère la liste des matchs de Ligue 1 synchronisés ou saisis manuellement.
CREATE TABLE IF NOT EXISTS `matches` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `api_id` INT UNIQUE NULL,          -- ID unique du match provenant de l'API Football
  `home_team_id` INT NOT NULL,
  `away_team_id` INT NOT NULL,
  `home_score` INT DEFAULT NULL,     -- Score final équipe domicile (NULL si pas encore joué)
  `away_score` INT DEFAULT NULL,     -- Score final équipe extérieur (NULL si pas encore joué)
  `status` VARCHAR(30) DEFAULT 'upcoming', -- Statut: 'upcoming' (A venir), 'live' (En cours), 'finished' (Terminé)
  `match_date` DATETIME NOT NULL,
  `result` VARCHAR(20) DEFAULT NULL, -- Résultat: 'home_win' (victoire dom), 'draw' (nul), 'away_win' (victoire ext)
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`home_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`away_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. TABLE: PREDICTIONS (Pronostics)
-- ---------------------------------------------------------------------
-- Enregistre les pronostics faits par les joueurs.
CREATE TABLE IF NOT EXISTS `predictions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `match_id` INT NOT NULL,
  `prediction` VARCHAR(20) NOT NULL, -- Choix: 'home_win', 'draw', 'away_win'
  `stake` INT NOT NULL DEFAULT 5,    -- Points misés: 5 ou 10
  `points_won` INT DEFAULT NULL,     -- Points remportés après résultat (ex: mise * 2 si win, 0 si loss)
  `status` VARCHAR(20) DEFAULT 'pending', -- Statut: 'pending' (En attente), 'win' (Gagné), 'loss' (Perdu)
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_user_match` (`user_id`, `match_id`), -- Empêche de faire plusieurs paris sur le même match
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
