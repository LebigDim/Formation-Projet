-- =====================================================================
-- BETZONE — setup_projet.sql
-- Script de mise en place des tables dans la base "projet" (WampServer)
--
-- COMMENT L'UTILISER :
--   1. Ouvrir phpMyAdmin → cliquer sur la base "projet"
--   2. Onglet "SQL" → coller ce script → cliquer "Exécuter"
-- =====================================================================

USE `projet`;

-- Désactiver les vérifications de clés étrangères le temps de recréer les tables
SET FOREIGN_KEY_CHECKS = 0;

-- Supprimer les tables dans le bon ordre (d'abord celles avec des dépendances)
DROP TABLE IF EXISTS `predictions`;
DROP TABLE IF EXISTS `matches`;
DROP TABLE IF EXISTS `teams`;
DROP TABLE IF EXISTS `users`;

-- Réactiver les vérifications
SET FOREIGN_KEY_CHECKS = 1;

-- ┌──────────────────────────────────────────────────────────────────┐
-- │  📸  POWERPOINT — Slide : BASE DE DONNÉES / MODÉLISATION        │
-- │  4 tables reliées : users → predictions → matches ← teams       │
-- └──────────────────────────────────────────────────────────────────┘

-- ---------------------------------------------------------------------
-- TABLE 1 : USERS
-- Stocke les comptes des joueurs
-- ---------------------------------------------------------------------
CREATE TABLE `users` (
  `id`         INT AUTO_INCREMENT PRIMARY KEY,
  `username`   VARCHAR(50)  NOT NULL UNIQUE,
  `email`      VARCHAR(100) NOT NULL UNIQUE,
  `password`   VARCHAR(255) NOT NULL,          -- Haché avec bcrypt
  `points`     INT          DEFAULT 340,        -- Solde de points initial
  `created_at` TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 2 : TEAMS
-- Stocke les clubs de Ligue 1 avec leurs logos
-- ---------------------------------------------------------------------
CREATE TABLE `teams` (
  `id`      INT AUTO_INCREMENT PRIMARY KEY,
  `name`    VARCHAR(100) NOT NULL,
  `logo_url` VARCHAR(255) NULL,
  `api_id`  INT          UNIQUE NULL    -- ID de l'équipe dans l'API Football
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 3 : MATCHES
-- Stocke les matchs de Ligue 1 (synchronisés ou simulés)
-- ---------------------------------------------------------------------
CREATE TABLE `matches` (
  `id`           INT AUTO_INCREMENT PRIMARY KEY,
  `api_id`       INT          UNIQUE NULL,       -- ID du match dans l'API Football
  `home_team_id` INT          NOT NULL,
  `away_team_id` INT          NOT NULL,
  `home_score`   INT          DEFAULT NULL,      -- NULL si match pas encore joué
  `away_score`   INT          DEFAULT NULL,
  `status`       VARCHAR(30)  DEFAULT 'upcoming',-- 'upcoming' | 'live' | 'finished'
  `match_date`   DATETIME     NOT NULL,
  `result`       VARCHAR(20)  DEFAULT NULL,      -- 'home_win' | 'draw' | 'away_win'
  `created_at`   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`home_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`away_team_id`) REFERENCES `teams`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- TABLE 4 : PREDICTIONS
-- Stocke les pronostics faits par les joueurs
-- ---------------------------------------------------------------------
CREATE TABLE `predictions` (
  `id`          INT AUTO_INCREMENT PRIMARY KEY,
  `user_id`     INT         NOT NULL,
  `match_id`    INT         NOT NULL,
  `prediction`  VARCHAR(20) NOT NULL,   -- 'home_win' | 'draw' | 'away_win'
  `stake`       INT         NOT NULL DEFAULT 5, -- Points misés (5 ou 10)
  `points_won`  INT         DEFAULT NULL,        -- Points gagnés après résultat
  `status`      VARCHAR(20) DEFAULT 'pending',   -- 'pending' | 'win' | 'loss'
  `created_at`  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `unique_user_match` (`user_id`, `match_id`), -- Un seul pari par match
  FOREIGN KEY (`user_id`)  REFERENCES `users`(`id`)   ON DELETE CASCADE,
  FOREIGN KEY (`match_id`) REFERENCES `matches`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- TRIGGERS : Empêcher une équipe de jouer deux fois le même jour
-- =====================================================================

DROP TRIGGER IF EXISTS `before_match_insert`;
DROP TRIGGER IF EXISTS `before_match_update`;

DELIMITER $$

CREATE TRIGGER `before_match_insert`
BEFORE INSERT ON `matches`
FOR EACH ROW
BEGIN
  DECLARE conflict_count INT DEFAULT 0;
  SELECT COUNT(*) INTO conflict_count
  FROM `matches`
  WHERE DATE(`match_date`) = DATE(NEW.`match_date`)
    AND (
      `home_team_id` = NEW.`home_team_id` OR
      `away_team_id` = NEW.`home_team_id` OR
      `home_team_id` = NEW.`away_team_id` OR
      `away_team_id` = NEW.`away_team_id`
    )
    AND NOT (`api_id` <=> NEW.`api_id`);
  IF conflict_count > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Conflit : une équipe ne peut pas jouer deux fois le même jour.';
  END IF;
END$$

CREATE TRIGGER `before_match_update`
BEFORE UPDATE ON `matches`
FOR EACH ROW
BEGIN
  DECLARE conflict_count INT DEFAULT 0;
  SELECT COUNT(*) INTO conflict_count
  FROM `matches`
  WHERE DATE(`match_date`) = DATE(NEW.`match_date`)
    AND (
      `home_team_id` = NEW.`home_team_id` OR
      `away_team_id` = NEW.`home_team_id` OR
      `home_team_id` = NEW.`away_team_id` OR
      `away_team_id` = NEW.`away_team_id`
    )
    AND `id` != NEW.`id`;
  IF conflict_count > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Conflit : une équipe ne peut pas jouer deux fois le même jour.';
  END IF;
END$$

DELIMITER ;

-- =====================================================================
-- Vérification finale
-- =====================================================================
SELECT 'Tables créées avec succès !' AS Statut;
SHOW TABLES;
