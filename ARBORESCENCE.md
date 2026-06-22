# Arborescence du projet — BetZone

```
BetZone/
│
├── 📁 Pages/                              ← Pages HTML du site
│   ├── Index.html                         → Accueil (hero, features, matchs populaires)
│   ├── matches.html                       → Liste des matchs Ligue 1
│   ├── pronostic.html                     → Faire un pronostic sur un match
│   ├── classement.html                    → Classement joueurs + boutique
│   ├── profil.html                        → Profil utilisateur + historique
│   ├── login.html                         → Connexion
│   └── register.html                      → Inscription
│
├── 📁 css/                                ← Feuilles de style (une par page)
│   ├── style.css                          → Styles globaux + page accueil
│   ├── matches.css                        → Page matchs
│   ├── pronostic.css                      → Page pronostic
│   ├── classement.css                     → Page classement
│   ├── profil.css                         → Page profil
│   ├── login.css                          → Page connexion
│   └── register.css                       → Page inscription
│
├── 📁 js/                                 ← Scripts JavaScript (un par page)
│   ├── auth.js                            → Gestion session JWT — chargé sur toutes les pages
│   ├── home.js                            → Chargement matchs + navigation accueil
│   ├── matches.js                         → Filtres, cartes matchs, auto-refresh
│   ├── pronostic.js                       → Ticket, mise, envoi du pronostic
│   ├── classement.js                      → Podium, tableau, boutique, récompense quotidienne
│   └── profil.js                          → Profil, statistiques, historique, graphique
│
├── 📁 images/
│   │
│   ├── 📁 backgrnd/                       ← Photos de fond
│   │   ├── Fondprojet.png                 → Hero page accueil (image originale)
│   │   ├── stadium_night.jpg              → Bannière matchs + fond login
│   │   ├── stadium_crowd.jpg              → Bannière classement
│   │   ├── stadium_aerial.jpg             → Section CTA page accueil
│   │   ├── stadium_interior.jpg           → Bannière profil
│   │   ├── football_player.jpg            → Cover de la carte profil
│   │   ├── ball_dark.jpg                  → Décoration page pronostic (VS)
│   │   └── bgconnection.webp              → Ancien fond login (remplacé)
│   │
│   └── 📁 icons/                          ← Icônes SVG (navigation, boutons, badges)
│       ├── home.svg
│       ├── trophy.svg
│       ├── chart.svg
│       ├── user.svg
│       ├── fire.svg
│       ├── rocket.svg
│       ├── calendar.svg
│       ├── lightning.svg
│       ├── target.svg
│       ├── ticket.svg
│       ├── trending.svg
│       ├── medal.svg
│       ├── silver-medal.svg
│       ├── bronze-medal.svg
│       ├── crown.svg
│       ├── gift.svg
│       ├── jersey.svg
│       ├── shirt.svg
│       ├── gloves.svg
│       ├── dice.svg
│       ├── lock.svg
│       ├── check-circle.svg
│       └── clipboard.svg
│
├── 📁 backend/                            ← Serveur Node.js (port 3000)
│   │
│   ├── server.js                          → Point d'entrée, configuration Express, sync auto
│   ├── .env                               → Variables d'environnement (DB, JWT secret...)
│   ├── .env.example                       → Modèle de configuration
│   ├── package.json                       → Dépendances Node.js
│   ├── integration_guide.md               → Guide d'intégration backend
│   │
│   ├── 📁 config/
│   │   └── db.js                          → Connexion MariaDB via pool mysql2 (port 3307)
│   │
│   ├── 📁 routes/                         ← Définition des endpoints API
│   │   ├── authRoutes.js                  → /api/auth  (login, register, me)
│   │   ├── matchRoutes.js                 → /api/matches
│   │   ├── predictionRoutes.js            → /api/predictions
│   │   ├── rankingRoutes.js               → /api/rankings
│   │   └── adminRoutes.js                 → /api/admin  (protégé admin)
│   │
│   ├── 📁 controllers/                    ← Logique métier de chaque route
│   │   ├── authController.js              → Inscription, connexion, génération JWT
│   │   ├── matchController.js             → CRUD matchs
│   │   ├── predictionController.js        → Enregistrer et lire les pronostics
│   │   ├── rankingController.js           → Calcul et tri du classement
│   │   └── adminController.js             → Stats globales, gestion users, résultats
│   │
│   ├── 📁 middlewares/                    ← Vérifications avant les routes
│   │   ├── authMiddleware.js              → Vérifie et décode le token JWT
│   │   └── adminMiddleware.js             → Vérifie que l'utilisateur est admin
│   │
│   ├── 📁 services/
│   │   └── footballApiService.js          → Synchronisation matchs depuis ligue1.json
│   │
│   ├── 📁 data/
│   │   └── ligue1.json                    → 18 équipes + matchs Ligue 1 (mode simulation)
│   │
│   └── 📁 database/
│       ├── setup_projet.sql               → Script de création des tables MariaDB
│       ├── schema.sql                     → Schéma alternatif
│       └── seed.js                        → Données de test / peuplement initial
│
├── app.jsx                                → ⚠️ Fichier résiduel React — non utilisé
├── main.jsx                               → ⚠️ Fichier résiduel React — non utilisé
└── ARBORESCENCE.md                        → Ce fichier
```

---

## Stack technique

| Couche      | Technologie                          |
|-------------|--------------------------------------|
| Frontend    | HTML / CSS / JavaScript (Vanilla)    |
| Backend     | Node.js + Express                    |
| Base de données | MariaDB 11.4 via WAMP (port 3307) |
| Auth        | JWT stocké dans `localStorage`       |
| Données     | `ligue1.json` (simulation, pas d'API externe) |
| Police      | Inter (Google Fonts)                 |

## Clés localStorage

| Clé            | Contenu                        |
|----------------|--------------------------------|
| `bz_token`     | Token JWT de session           |
| `bz_user`      | Données utilisateur (JSON)     |
| `bz_owned`     | Items achetés en boutique      |
| `bz_daily_claim` | Date du dernier bonus quotidien |
