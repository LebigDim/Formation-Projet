const mysql = require('mysql2/promise');
require('dotenv').config();

// Configuration du pool de connexions MySQL
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'betzone',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Nécessaire pour MySQL 8.x (caching_sha2_password) sans SSL
  ssl: false
};

console.log(`[Database] Tentative de connexion sur ${dbConfig.host}:${dbConfig.port}...`);

// Création du pool
const pool = mysql.createPool(dbConfig);

// Fonction utilitaire pour tester la connexion au démarrage du serveur
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('[Database] Connexion réussie à la base de données MySQL !');
    
    // Vérification rapide que la base est accessible
    const [rows] = await connection.query('SELECT DATABASE() as dbName');
    console.log(`[Database] Base de données active : ${rows[0].dbName}`);
    
    connection.release();
  } catch (error) {
    console.error('[Database] ERREUR de connexion MySQL :');
    console.error(error.message);
    console.error('--> Assurez-vous que votre serveur MySQL (WampServer, XAMPP, Laragon, Docker...) est lancé.');
    console.error(`--> Vérifiez que la base "${dbConfig.database}" existe et que l'utilisateur "${dbConfig.user}" a les accès nécessaires.`);
  }
}

testConnection();

module.exports = pool;
