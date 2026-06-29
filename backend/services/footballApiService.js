const db = require('../config/db');
const path = require('path');
require('dotenv').config();

const LIGUE1_DATA = require(path.join(__dirname, '../data/ligue1.json'));

// Liste d'équipes mockées de Ligue 1 (au cas où l'API n'est pas configurée)
const MOCK_TEAMS = [
  { api_id: 85, name: "Paris SG", logo_url: "https://media.api-sports.io/football/teams/85.png" },
  { api_id: 81, name: "Marseille", logo_url: "https://media.api-sports.io/football/teams/81.png" },
  { api_id: 80, name: "Lyon", logo_url: "https://media.api-sports.io/football/teams/80.png" },
  { api_id: 91, name: "Monaco", logo_url: "https://media.api-sports.io/football/teams/91.png" },
  { api_id: 79, name: "Lille", logo_url: "https://media.api-sports.io/football/teams/79.png" },
  { api_id: 84, name: "Nice", logo_url: "https://media.api-sports.io/football/teams/84.png" },
  { api_id: 116, name: "Lens", logo_url: "https://media.api-sports.io/football/teams/116.png" },
  { api_id: 94, name: "Rennes", logo_url: "https://media.api-sports.io/football/teams/94.png" },
  { api_id: 106, name: "Brest", logo_url: "https://media.api-sports.io/football/teams/106.png" },
  { api_id: 98, name: "Strasbourg", logo_url: "https://media.api-sports.io/football/teams/98.png" },
  { api_id: 108, name: "Saint-Etienne", logo_url: "https://media.api-sports.io/football/teams/108.png" },
  { api_id: 111, name: "Le Havre", logo_url: "https://media.api-sports.io/football/teams/111.png" },
  { api_id: 83, name: "Nantes", logo_url: "https://media.api-sports.io/football/teams/83.png" },
  { api_id: 93, name: "Reims", logo_url: "https://media.api-sports.io/football/teams/93.png" },
  { api_id: 96, name: "Auxerre", logo_url: "https://media.api-sports.io/football/teams/96.png" },
  { api_id: 97, name: "Toulouse", logo_url: "https://media.api-sports.io/football/teams/97.png" },
  { api_id: 77, name: "Angers", logo_url: "https://media.api-sports.io/football/teams/77.png" },
  { api_id: 82, name: "Montpellier", logo_url: "https://media.api-sports.io/football/teams/82.png" }
];

/**
 * Service pour interagir avec l'API Football.
 * Intègre un fallback de simulation en cas d'absence de clé API.
 */
class FootballApiService {
  
  /**
   * Vérifie si le mode simulation doit être utilisé
   */
  shouldSimulate() {
    const key = process.env.API_FOOTBALL_KEY;
    const simulate = process.env.API_FOOTBALL_SIMULATE;
    return !key || key.trim() === '' || simulate === 'true';
  }

  /**
   * Récupère et enregistre les équipes de Ligue 1 dans la base de données
   */
  async syncTeams() {
    try {
      let teamsData = [];

      if (this.shouldSimulate()) {
        console.log('[Football Service] Synchronisation des équipes depuis ligue1.json...');
        teamsData = LIGUE1_DATA.teams;
      } else {
        console.log('[Football Service] Synchronisation des équipes depuis API Football réelle...');
        const host = process.env.API_FOOTBALL_HOST || 'v3.football.api-sports.io';
        const apiKey = process.env.API_FOOTBALL_KEY;

        const response = await fetch(`https://${host}/teams?league=61&season=2024`, {
          method: 'GET',
          headers: {
            'x-rapidapi-key': apiKey,
            'x-rapidapi-host': host
          }
        });

        if (!response.ok) {
          throw new Error(`API Football a répondu avec le statut ${response.status}`);
        }

        const data = await response.json();
        
        if (data.response && data.response.length > 0) {
          teamsData = data.response.map(item => ({
            api_id: item.team.id,
            name: item.team.name,
            logo_url: item.team.logo
          }));
        } else {
          console.warn('[Football Service] Aucune équipe trouvée dans la réponse de l\'API. Utilisation des mock teams.');
          teamsData = MOCK_TEAMS;
        }
      }

      // Enregistrer chaque équipe en BDD (INSERT ON DUPLICATE KEY UPDATE)
      for (const team of teamsData) {
        await db.query(
          `INSERT INTO teams (name, logo_url, api_id) 
           VALUES (?, ?, ?) 
           ON DUPLICATE KEY UPDATE name = VALUES(name), logo_url = VALUES(logo_url)`,
          [team.name, team.logo_url, team.api_id]
        );
      }

      console.log(`[Football Service] ${teamsData.length} équipes synchronisées avec succès !`);
      return { success: true, count: teamsData.length };

    } catch (error) {
      console.error('[Football Service] Erreur lors de la synchronisation des équipes :', error.message);
      // Fallback automatique sur les mocks en cas d'erreur réseau
      console.log('[Football Service] Tentative de secours avec les données locales...');
      try {
        for (const team of MOCK_TEAMS) {
          await db.query(
            `INSERT INTO teams (name, logo_url, api_id) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE name = VALUES(name)`,
            [team.name, team.logo_url, team.api_id]
          );
        }
        return { success: true, count: MOCK_TEAMS.length, message: "Secours local utilisé" };
      } catch (dbError) {
        console.error('[Football Service] Erreur critique lors de la tentative de secours BDD :', dbError.message);
        throw error;
      }
    }
  }

  /**
   * Récupère et enregistre les matchs de Ligue 1
   */
  async syncMatches() {
    try {
      // 1. Assurer que les équipes existent d'abord
      await this.syncTeams();

      let fixturesData = [];

      if (this.shouldSimulate()) {
        console.log('[Football Service] Synchronisation des matchs depuis ligue1.json...');
        fixturesData = this.generateMatchesFromJson();
      } else {
        console.log('[Football Service] Synchronisation des matchs depuis API Football réelle...');
        const host = process.env.API_FOOTBALL_HOST || 'v3.football.api-sports.io';
        const apiKey = process.env.API_FOOTBALL_KEY;

        const response = await fetch(`https://${host}/fixtures?league=61&season=2024`, {
          method: 'GET',
          headers: {
            'x-rapidapi-key': apiKey,
            'x-rapidapi-host': host
          }
        });

        if (!response.ok) {
          throw new Error(`API Football a répondu avec le statut ${response.status}`);
        }

        const data = await response.json();
        
        if (data.response && data.response.length > 0) {
          fixturesData = data.response.map(item => {
            let status = 'upcoming';
            const shortStatus = item.fixture.status.short;
            
            if (['1H', '2H', 'HT', 'ET', 'P', 'LIVE'].includes(shortStatus)) {
              status = 'live';
            } else if (['FT', 'AET', 'PEN'].includes(shortStatus)) {
              status = 'finished';
            }

            return {
              api_id: item.fixture.id,
              home_api_id: item.teams.home.id,
              away_api_id: item.teams.away.id,
              home_score: item.goals.home,
              away_score: item.goals.away,
              status: status,
              match_date: new Date(item.fixture.date)
            };
          });
        } else {
          console.warn('[Football Service] Aucun match trouvé dans l\'API. Utilisation de la simulation.');
          fixturesData = this.generateSimulatedMatches();
        }
      }

      // Enregistrer les matchs en BDD
      let insertedCount = 0;
      for (const fix of fixturesData) {
        // Trouver les IDs internes des équipes à partir de leurs api_ids
        const [homeTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.home_api_id]);
        const [awayTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.away_api_id]);

        if (homeTeam.length > 0 && awayTeam.length > 0) {
          const home_team_id = homeTeam[0].id;
          const away_team_id = awayTeam[0].id;

          // Vérifier qu'aucune des deux équipes ne joue déjà ce jour-là (autre match)
          const [conflict] = await db.query(`
            SELECT id FROM matches
            WHERE DATE(match_date) = DATE(?)
              AND (home_team_id = ? OR away_team_id = ? OR home_team_id = ? OR away_team_id = ?)
              AND NOT (api_id <=> ?)
            LIMIT 1
          `, [fix.match_date, home_team_id, home_team_id, away_team_id, away_team_id, fix.api_id]);

          if (conflict.length > 0) {
            console.warn(`[Football Service] Conflit de planning ignoré : api_id=${fix.api_id} (une équipe joue déjà ce jour-là).`);
            continue;
          }

          // Calculer le résultat final du match si terminé
          let result = null;
          if (fix.status === 'finished' && fix.home_score !== null && fix.away_score !== null) {
            if (fix.home_score > fix.away_score) result = 'home_win';
            else if (fix.home_score < fix.away_score) result = 'away_win';
            else result = 'draw';
          }

          await db.query(
            `INSERT INTO matches (api_id, home_team_id, away_team_id, home_score, away_score, status, match_date, result)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               home_score = VALUES(home_score),
               away_score = VALUES(away_score),
               match_date = VALUES(match_date),
               status = IF(
                 (status = 'live' AND VALUES(status) = 'upcoming')
                 OR (status = 'finished' AND VALUES(status) = 'upcoming' AND VALUES(match_date) <= NOW()),
                 status,
                 VALUES(status)
               ),
               result = IF(VALUES(status) = 'upcoming', NULL, COALESCE(result, VALUES(result))),
               home_score = IF(VALUES(status) = 'upcoming', NULL, VALUES(home_score)),
               away_score = IF(VALUES(status) = 'upcoming', NULL, VALUES(away_score))`,
            [fix.api_id, home_team_id, away_team_id, fix.home_score, fix.away_score, fix.status, fix.match_date, result]
          );
          insertedCount++;
        }
      }

      console.log(`[Football Service] ${insertedCount} matchs insérés/mis à jour.`);
      return { success: true, count: insertedCount };

    } catch (error) {
      console.error('[Football Service] Erreur lors de la synchronisation des matchs :', error.message);
      // Fallback automatique sur simulation locale
      try {
        console.log('[Football Service] Tentative de secours locale pour les matchs...');
        const fixturesData = this.generateMatchesFromJson();
        let count = 0;
        for (const fix of fixturesData) {
          const [homeTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.home_api_id]);
          const [awayTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.away_api_id]);
          if (homeTeam.length > 0 && awayTeam.length > 0) {
            const home_team_id = homeTeam[0].id;
            const away_team_id = awayTeam[0].id;

            const [conflict] = await db.query(`
              SELECT id FROM matches
              WHERE DATE(match_date) = DATE(?)
                AND (home_team_id = ? OR away_team_id = ? OR home_team_id = ? OR away_team_id = ?)
                AND NOT (api_id <=> ?)
              LIMIT 1
            `, [fix.match_date, home_team_id, home_team_id, away_team_id, away_team_id, fix.api_id]);

            if (conflict.length > 0) {
              console.warn(`[Football Service] Conflit de planning ignoré (secours) : api_id=${fix.api_id}.`);
              continue;
            }

            let result = null;
            if (fix.status === 'finished') {
              if (fix.home_score > fix.away_score) result = 'home_win';
              else if (fix.home_score < fix.away_score) result = 'away_win';
              else result = 'draw';
            }
            await db.query(
              `INSERT INTO matches (api_id, home_team_id, away_team_id, home_score, away_score, status, match_date, result)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON DUPLICATE KEY UPDATE
                 match_date = VALUES(match_date),
                 status = IF(
                   (status = 'live' AND VALUES(status) = 'upcoming')
                   OR (status = 'finished' AND VALUES(status) = 'upcoming' AND VALUES(match_date) <= NOW()),
                   status,
                   VALUES(status)
                 ),
                 result = IF(VALUES(status) = 'upcoming', NULL, COALESCE(result, VALUES(result))),
                 home_score = IF(VALUES(status) = 'upcoming', NULL, VALUES(home_score)),
                 away_score = IF(VALUES(status) = 'upcoming', NULL, VALUES(away_score))`,
              [fix.api_id, home_team_id, away_team_id, fix.home_score, fix.away_score, fix.status, fix.match_date, result]
            );
            count++;
          }
        }
        return { success: true, count: count, message: "Secours local utilisé" };
      } catch (dbError) {
        console.error('[Football Service] Erreur de fallback critique :', dbError.message);
        throw error;
      }
    }
  }

  /**
   * Construit la liste des matchs depuis ligue1.json.
   * Le champ "date" utilise le format "±Xd HH:MM" relatif à aujourd'hui.
   */
  generateMatchesFromJson() {
    const now = new Date();

    return LIGUE1_DATA.matches.map(m => {
      // Parsing du format "±Xd HH:MM" → ex: "-2d20:45", "1d18:00", "0d20:45"
      const match = m.date.match(/^(-?\d+)d(\d{2}):(\d{2})$/);
      const dayOffset = parseInt(match[1], 10);
      const hours     = parseInt(match[2], 10);
      const minutes   = parseInt(match[3], 10);

      const matchDate = new Date(now);
      matchDate.setDate(now.getDate() + dayOffset);
      matchDate.setHours(hours, minutes, 0, 0);

      return {
        api_id:      m.api_id,
        home_api_id: m.home,
        away_api_id: m.away,
        home_score:  m.home_score,
        away_score:  m.away_score,
        status:      m.status,
        match_date:  matchDate
      };
    });
  }
}

module.exports = new FootballApiService();
