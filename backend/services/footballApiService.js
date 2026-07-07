const db = require('../config/db');
const path = require('path');

const LIGUE1_DATA = require(path.join(__dirname, '../data/ligue1.json'));


/* synchro avec le json ligue1  */

class FootballApiService {

  /* récupère et enregistre les équipes de Ligue 1 dans la base de données */
  
  async syncTeams() {
    const teamsData = LIGUE1_DATA.teams;

    for (const team of teamsData) {
      const [existing] = await db.query('SELECT id FROM teams WHERE api_id = ?', [team.api_id]);

      if (existing.length > 0) {
        await db.query(
          'UPDATE teams SET name = ?, logo_url = ? WHERE api_id = ?',
          [team.name, team.logo_url, team.api_id]
        );
      } else {
        await db.query(
          'INSERT INTO teams (name, logo_url, api_id) VALUES (?, ?, ?)',
          [team.name, team.logo_url, team.api_id]
        );
      }
    }

    console.log(`[Football Service] ${teamsData.length} équipes synchronisées avec succès !`);
    return { success: true, count: teamsData.length };
  }

 /* récup match et enregistre */
  async syncMatches() {
    await this.syncTeams();

    const fixturesData = this.generateMatchesFromJson();

    /* save en BDD */
    let insertedCount = 0;
    for (const fix of fixturesData) {
      /* id equipe par l'API */
      const [homeTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.home_api_id]);
      const [awayTeam] = await db.query('SELECT id FROM teams WHERE api_id = ?', [fix.away_api_id]);

      if (homeTeam.length === 0 || awayTeam.length === 0) {
        continue;
      }

      const home_team_id = homeTeam[0].id;
      const away_team_id = awayTeam[0].id;

      await this.saveMatch(fix, home_team_id, away_team_id);
      insertedCount++;
    }

    console.log(`[Football Service] ${insertedCount} matchs insérés/mis à jour.`);
    return { success: true, count: insertedCount };
  }

  /* résultat match  */

  computeResult(fix) {
    if (fix.status !== 'finished' || fix.home_score === null || fix.away_score === null) {
      return null;
    }
    if (fix.home_score > fix.away_score) return 'home_win';
    if (fix.home_score < fix.away_score) return 'away_win';
    return 'draw';
  }

  /* match si existe pas, ou MAJ */
   
  async saveMatch(fix, home_team_id, away_team_id) {
    const [existingRows] = await db.query('SELECT status FROM matches WHERE api_id = ?', [fix.api_id]);

    if (existingRows.length === 0) {
      const result = this.computeResult(fix);
      await db.query(
        `INSERT INTO matches (api_id, home_team_id, away_team_id, home_score, away_score, status, match_date, result)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [fix.api_id, home_team_id, away_team_id, fix.home_score, fix.away_score, fix.status, fix.match_date, result]
      );
      return;
    }

    const currentStatus = existingRows[0].status;
    let statusToSave = fix.status;

    if ((currentStatus === 'live' || currentStatus === 'finished') && fix.status === 'upcoming') {
      statusToSave = currentStatus; /* garder ancien statut */
    }

    const isUpcoming = statusToSave === 'upcoming';
    const result = isUpcoming ? null : this.computeResult(fix);

    await db.query(
      `UPDATE matches
       SET home_score = ?, away_score = ?, match_date = ?, status = ?, result = ?
       WHERE api_id = ?`,
      [
        isUpcoming ? null : fix.home_score,
        isUpcoming ? null : fix.away_score,
        fix.match_date,
        statusToSave,
        result,
        fix.api_id
      ]
    );
  }

  /* génération des match */
  
  generateMatchesFromJson() {
    const now = new Date();

    return LIGUE1_DATA.matches.map(m => {
      const parsedDate = this.parseRelativeDate(m.date);

      const matchDate = new Date(now);
      matchDate.setDate(now.getDate() + parsedDate.dayOffset);
      matchDate.setHours(parsedDate.hours, parsedDate.minutes, 0, 0);
/* heure actuelle + 95 min match */
      const finishTime = new Date(matchDate.getTime() + 95 * 60 * 1000);
      let status;
      if (now < matchDate) status = 'upcoming';
      else if (now < finishTime) status = 'live';
      else status = 'finished';

      const isPlayed = status !== 'upcoming';

      return {
        api_id:      m.api_id,
        home_api_id: m.home,
        away_api_id: m.away,
        home_score:  isPlayed ? m.home_score : null,
        away_score:  isPlayed ? m.away_score : null,
        status:      status,
        match_date:  matchDate
      };
    });
  }
  parseRelativeDate(dateString) {
    const dIndex = dateString.indexOf('d');
    const dayOffset = parseInt(dateString.substring(0, dIndex), 10);

    const timePart = dateString.substring(dIndex + 1); /* "20:45" */
    const timeParts = timePart.split(':');

    return {
      dayOffset: dayOffset,
      hours: parseInt(timeParts[0], 10),
      minutes: parseInt(timeParts[1], 10)
    };
  }
}

module.exports = new FootballApiService();
