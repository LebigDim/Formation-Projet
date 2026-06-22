const db = require('../config/db');
const bcrypt = require('bcryptjs');

// Joueurs fictifs issus de la maquette front-end classement.html
const MOCK_PLAYERS = [
  { username: 'LucasM', email: 'lucas@betzone.com', points: 2540 },
  { username: 'EmmaB', email: 'emma@betzone.com', points: 2310 },
  { username: 'ThomasH', email: 'thomas@betzone.com', points: 2105 },
  { username: 'JulienD', email: 'julien.d@betzone.com', points: 1890 }, // Le joueur principal "Vous"
  { username: 'NathanA', email: 'nathan@betzone.com', points: 1720 },
  { username: 'ClaireL', email: 'claire@betzone.com', points: 1605 },
  { username: 'RaphaelP', email: 'raphael@betzone.com', points: 1480 }
];

async function runSeeder() {
  console.log('[Seeder] Initialisation du peuplement de la base de données...');
  
  try {
    // 1. Vérification que la connexion fonctionne
    const [dbCheck] = await db.query('SELECT DATABASE() as db');
    console.log(`[Seeder] Connecté à la base de données : ${dbCheck[0].db}`);

    // 2. Vérification que la table users existe
    const [tables] = await db.query("SHOW TABLES LIKE 'users'");
    if (tables.length === 0) {
      console.error('[Seeder] ERREUR : La table "users" n\'existe pas.');
      console.error('--> Veuillez d\'abord exécuter le script SQL "backend/database/schema.sql" sur votre serveur MySQL.');
      process.exit(1);
    }

    // 3. Peupler les utilisateurs mockés
    console.log('[Seeder] Création des comptes joueurs fictifs...');
    
    // Mot de passe standard crypté pour tous les comptes de test : "password123"
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('password123', salt);

    let insertedCount = 0;
    for (const player of MOCK_PLAYERS) {
      // Vérifier si l'utilisateur existe déjà
      const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [player.username]);
      
      if (existing.length === 0) {
        await db.query(
          'INSERT INTO users (username, email, password, points) VALUES (?, ?, ?, ?)',
          [player.username, player.email, hashedPassword, player.points]
        );
        console.log(`- Joueur ajouté : ${player.username} (${player.points} pts)`);
        insertedCount++;
      } else {
        // Optionnel : Mettre à jour les points pour correspondre à la maquette
        await db.query('UPDATE users SET points = ? WHERE username = ?', [player.points, player.username]);
        console.log(`- Joueur déjà existant, points synchronisés : ${player.username} (${player.points} pts)`);
      }
    }

    console.log('====================================================');
    console.log(`[Seeder] Peuplement terminé !`);
    console.log(`- Nouveaux utilisateurs créés : ${insertedCount}`);
    console.log(`- Mot de passe par défaut pour tous : password123`);
    console.log('====================================================');
    process.exit(0);

  } catch (error) {
    console.error('[Seeder] Erreur critique lors du peuplement :', error.message);
    process.exit(1);
  }
}

// Lancement du seeder
runSeeder();
