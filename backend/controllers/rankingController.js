const db = require('../config/db');

/**
 * OBTENIR LE CLASSEMENT GÉNÉRAL DES UTILISATEURS
 * Trie les utilisateurs par points décroissants (ORDER BY points DESC).
 */
exports.getRankings = async (req, res) => {
  try {
    // Récupérer les utilisateurs avec le nombre total de paris et de victoires
    const [rows] = await db.query(`
      SELECT 
        u.id, 
        u.username, 
        u.points,
        COUNT(p.id) as total_played,
        SUM(CASE WHEN p.status = 'win' THEN 1 ELSE 0 END) as total_wins
      FROM users u
      LEFT JOIN predictions p ON u.id = p.user_id
      GROUP BY u.id
      ORDER BY u.points DESC, u.username ASC
    `);

    // Formater la réponse pour inclure l'avatar initials et le taux de réussite
    const rankings = rows.map((user, index) => {
      const totalPlayed = Number(user.total_played) || 0;
      const totalWins = Number(user.total_wins) || 0;
      const successRate = totalPlayed > 0 ? Math.round((totalWins / totalPlayed) * 100) : 0;
      
      // Générer l'avatar à partir du pseudo (ex: "JulienD" -> "JD", "Lucas" -> "LU")
      const name = user.username || '';
      let avatar = '??';
      if (name.length >= 2) {
        avatar = (name[0] + name[1]).toUpperCase();
      } else if (name.length === 1) {
        avatar = name[0].toUpperCase();
      }

      return {
        rank: index + 1, // Le rang est basé sur la position triée (1-indexed)
        id: user.id,
        username: user.username,
        avatar,
        points: user.points,
        stats: {
          totalPlayed,
          totalWins,
          successRate
        }
      };
    });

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
