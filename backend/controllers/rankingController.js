const db = require('../config/db');

/* classement general des users */
exports.getRankings = async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT id, username, points
      FROM users
      ORDER BY points DESC, username ASC
    `);

    /* recupere tous les pronostics pour calculer les stats user en js */
    const [predictions] = await db.query('SELECT user_id, status FROM predictions');

    const rankings = [];
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      const userPredictions = predictions.filter(p => p.user_id === user.id);
      const totalPlayed = userPredictions.length;
      const totalWins = userPredictions.filter(p => p.status === 'win').length;
      const successRate = totalPlayed > 0 ? Math.round((totalWins / totalPlayed) * 100) : 0;

      /* genere avatar par initial */
      const name = user.username || '';
      let avatar = '??';
      if (name.length >= 2) {
        avatar = (name[0] + name[1]).toUpperCase();
      } else if (name.length === 1) {
        avatar = name[0].toUpperCase();
      }

      rankings.push({
        rank: i + 1, /* le rang est basé sur la position trier */
        id: user.id,
        username: user.username,
        avatar: avatar,
        points: user.points,
        stats: {
          totalPlayed: totalPlayed,
          totalWins: totalWins,
          successRate: successRate
        }
      });
    }

    return res.status(200).json({
      success: true,
      count: rankings.length,
      rankings
    });

  } catch (error) {
    console.error("[Ranking Controller Error]", error);
    return res.status(500).json({ 
      success: false, 
      message: "Une erreur est survenue lors du calcul du classement." 
    });
  }
};
