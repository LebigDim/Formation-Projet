# Guide d'Intégration Front-End (Vanilla JS & Fetch)

Ce guide contient des exemples concrets de code JavaScript à intégrer dans vos pages HTML existantes pour les connecter à l'API de votre back-end.

---

## Configuration Globale

Ajoutez ou modifiez une variable globale pour l'URL de votre API dans votre fichier [auth.js](file:///c:/Users/ALAJI/Bureau/VSSCODE/Projet/js/auth.js) :

```javascript
const API_URL = "http://localhost:3000/api";
```

---

## 1. Connexion (`Pages/login.html`)

Remplacez le gestionnaire de soumission du formulaire dans vos scripts par :

```javascript
const loginForm = document.querySelector(".auth-card");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Récupérer les champs de saisie
    const emailInput = loginForm.querySelector('input[type="email"]');
    const passwordInput = loginForm.querySelector('input[type="password"]');

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          loginIdentifier: emailInput.value, // accepte email ou pseudo
          password: passwordInput.value
        })
      });

      const data = await response.json();

      if (data.success) {
        // Enregistrer le token JWT et les infos de l'utilisateur
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        localStorage.setItem("isLoggedIn", "true");

        // Redirection vers le profil
        window.location.href = "profil.html";
      } else {
        alert(data.message || "Erreur de connexion");
      }
    } catch (error) {
      console.error("Erreur lors de la requête de connexion:", error);
      alert("Une erreur de réseau est survenue.");
    }
  });
}
```

---

## 2. Inscription (`Pages/register.html`)

```javascript
const registerForm = document.querySelector(".auth-card");

if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const usernameInput = registerForm.querySelector('input[type="text"]');
    const emailInput = registerForm.querySelector('input[type="email"]');
    const passwordInputs = registerForm.querySelectorAll('input[type="password"]');

    const password = passwordInputs[0].value;
    const confirmPassword = passwordInputs[1].value;

    if (password !== confirmPassword) {
      alert("Les mots de passe ne correspondent pas.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          username: usernameInput.value,
          email: emailInput.value,
          password: password
        })
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        localStorage.setItem("isLoggedIn", "true");

        alert("Compte créé avec succès !");
        window.location.href = "profil.html";
      } else {
        alert(data.message || "Erreur lors de l'inscription");
      }
    } catch (error) {
      console.error("Erreur d'inscription:", error);
    }
  });
}
```

---

## 3. Liste des Matchs (`Pages/matches.html`)

Au chargement de la page, récupérez les matchs de la base de données et injectez-les dans le DOM :

```javascript
document.addEventListener("DOMContentLoaded", async () => {
  const matchesGrid = document.querySelector(".matches-grid");
  if (!matchesGrid) return;

  try {
    const response = await fetch(`${API_URL}/matches`);
    const data = await response.json();

    if (data.success) {
      // Vider le conteneur statique HTML
      matchesGrid.innerHTML = "";

      data.matches.forEach(match => {
        const matchCard = document.createElement("div");
        matchCard.className = "match-card";

        // Définir la classe CSS du statut
        let statusClass = "upcoming";
        let statusLabel = "À venir";
        if (match.status === "live") {
          statusClass = "live";
          statusLabel = "En cours";
        } else if (match.status === "finished") {
          statusClass = "finished";
          statusLabel = "✓ Terminé";
        }

        // Affichage des scores ou de l'heure du match
        let scoreOrTimeHTML = "";
        if (match.status === "upcoming") {
          const dateObj = new Date(match.match_date);
          const timeString = dateObj.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
          scoreOrTimeHTML = `
            <span class="time-text">${timeString}</span>
            <span class="time-label">${dateObj.toLocaleDateString("fr-FR", { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          `;
        } else {
          scoreOrTimeHTML = `
            <span class="score-text">${match.home_score} - ${match.away_score}</span>
            <span class="score-time">${match.status === "finished" ? "FT" : "Live"}</span>
          `;
        }

        // Bouton d'action (Pronostiquer ou désactivé si fini)
        let actionButtonHTML = "";
        if (match.status === "finished") {
          actionButtonHTML = `<button class="card-action-btn disabled" disabled>Terminé</button>`;
        } else {
          actionButtonHTML = `<a href="pronostic.html?matchId=${match.id}" class="card-action-btn">Pronostiquer →</a>`;
        }

        matchCard.innerHTML = `
          <div class="card-header">
            <span class="league-badge">Ligue 1</span>
            <span class="status-badge ${statusClass}">${statusLabel}</span>
          </div>
          <div class="teams-area">
            <div class="team">
              <img src="${match.home_team_logo}" alt="${match.home_team_name}" class="team-logo" style="width:40px;height:40px;">
              <p>${match.home_team_name}</p>
            </div>
            <div class="score-center">
              ${scoreOrTimeHTML}
            </div>
            <div class="team">
              <img src="${match.away_team_logo}" alt="${match.away_team_name}" class="team-logo" style="width:40px;height:40px;">
              <p>${match.away_team_name}</p>
            </div>
          </div>
          ${actionButtonHTML}
        `;

        matchesGrid.appendChild(matchCard);
      });
    }
  } catch (error) {
    console.error("Erreur chargement des matchs:", error);
  }
});
```

---

## 4. Prendre un Pronostic (`Pages/pronostic.html`)

Récupérez le `matchId` de l'URL, affichez le match et envoyez le pronostic :

```javascript
// Variable d'état
const urlParams = new URLSearchParams(window.location.search);
const matchId = urlParams.get("matchId");

let selectedChoice = null; // 'home_win', 'draw', or 'away_win'
let selectedStake = null;  // 5 or 10

document.addEventListener("DOMContentLoaded", async () => {
  if (!matchId) return;

  // Récupérer les détails du match
  try {
    const response = await fetch(`${API_URL}/matches`);
    const data = await response.json();
    const match = data.matches.find(m => m.id == matchId);

    if (match) {
      // Injecter les données dans l'interface
      document.getElementById('team1Name').textContent = match.home_team_name;
      document.getElementById('team2Name').textContent = match.away_team_name;
      
      // Insérer les logos d'équipes dans les conteneurs existants
      document.getElementById('logo1').innerHTML = `<img src="${match.home_team_logo}" style="width: 50px;">`;
      document.getElementById('logo2').innerHTML = `<img src="${match.away_team_logo}" style="width: 50px;">`;
      
      document.getElementById('matchDatetime').textContent = new Date(match.match_date).toLocaleString("fr-FR");
      document.getElementById('bcTeams').textContent = `${match.home_team_name} VS ${match.away_team_name}`;
      document.getElementById('choiceLabel1').textContent = `Victoire ${match.home_team_name}`;
      document.getElementById('choiceLabel2').textContent = `Victoire ${match.away_team_name}`;
    }
  } catch (error) {
    console.error("Erreur de récupération du match:", error);
  }
});

// Appelée lors du clic sur le bouton de validation du ticket
async function submitPronostic() {
  if (!selectedChoice || !selectedStake || !matchId) return;

  const token = localStorage.getItem("token");

  try {
    const response = await fetch(`${API_URL}/predictions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({
        matchId: Number(matchId),
        prediction: selectedChoice,
        stake: Number(selectedStake)
      })
    });

    const data = await response.json();

    if (data.success) {
      // Mettre à jour l'affichage des points du header avec la balance retournée par le serveur
      if (data.remainingPoints !== undefined) {
        document.getElementById("headerPoints").textContent = `${data.remainingPoints} pts`;
        const localUser = JSON.parse(localStorage.getItem("user") || "{}");
        localUser.points = data.remainingPoints;
        localStorage.setItem("user", JSON.stringify(localUser));
      }
      
      // Ouvrir la pop-up de confirmation
      const overlay = document.getElementById('confirmOverlay');
      document.getElementById('confirmMsg').innerHTML = `Pronostic enregistré avec succès !<br>Mise de ${selectedStake} points.`;
      overlay.classList.add('show');
    } else {
      alert(data.message || "Erreur d'enregistrement du pronostic.");
    }
  } catch (error) {
    console.error("Erreur lors de la validation du prono:", error);
    alert("Impossible de soumettre le pronostic.");
  }
}
```

---

## 5. Profil et Statistiques (`Pages/profil.html`)

Chargez les informations utilisateur et l'historique des paris via des routes sécurisées :

```javascript
document.addEventListener("DOMContentLoaded", async () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "login.html";
    return;
  }

  // 1. Récupérer le Profil
  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    const data = await response.json();

    if (data.success) {
      const user = data.user;
      
      // Injecter les données
      document.querySelector(".profile-name").textContent = user.username;
      document.querySelector(".pts-num").textContent = user.points;
      
      // Ajuster l'avatar texte (les deux premières lettres)
      const initials = (user.username[0] + (user.username[1] || '')).toUpperCase();
      document.querySelector(".profile-avatar").textContent = initials;
      document.querySelector(".avatar-circle").textContent = initials;
      document.querySelector(".points-badge span:last-child").textContent = `${user.points} pts`;

      // Statistiques globales
      document.querySelector(".mini-stats .mini-stat:first-child .mini-val").textContent = `${user.stats.successRate}%`;
      document.querySelector(".mini-stats .mini-stat:last-child .mini-val").textContent = user.stats.totalPlayed;

      // Stats du tableau de bord
      const statNums = document.querySelectorAll(".stat-card .stat-num");
      statNums[0].textContent = user.stats.totalPlayed;
      statNums[1].textContent = user.stats.totalWins;
      statNums[2].textContent = `${user.stats.successRate}%`;
      statNums[3].textContent = user.points;
    }
  } catch (error) {
    console.error("Erreur chargement du profil:", error);
  }

  // 2. Récupérer l'Historique de paris
  try {
    const response = await fetch(`${API_URL}/predictions/me`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    const data = await response.json();

    if (data.success) {
      const tbody = document.querySelector(".history-table tbody");
      tbody.innerHTML = ""; // Vider l'historique statique

      data.predictions.slice(0, 5).forEach(pred => {
        const tr = document.createElement("tr");

        let resultBadgeHTML = "";
        let ptsClass = "zero";
        let ptsLabel = "+0";

        if (pred.prediction_status === "win") {
          resultBadgeHTML = `<span class="result-badge correct">✓ Gagné</span>`;
          ptsClass = "plus";
          ptsLabel = `+${pred.points_won}`;
        } else if (pred.prediction_status === "loss") {
          resultBadgeHTML = `<span class="result-badge incorrect">✗ Perdu</span>`;
          ptsClass = "zero";
          ptsLabel = "+0";
        } else {
          resultBadgeHTML = `<span class="result-badge pending">En attente</span>`;
          ptsClass = "zero";
          ptsLabel = "—";
        }

        // Traduire le choix utilisateur
        const choiceLabels = {
          home_win: `Victoire ${pred.home_team_name}`,
          draw: "Match nul",
          away_win: `Victoire ${pred.away_team_name}`
        };

        tr.innerHTML = `
          <td><strong>${pred.home_team_name} vs ${pred.away_team_name}</strong></td>
          <td>Mise : ${pred.stake} pts (${choiceLabels[pred.user_choice]})</td>
          <td>${resultBadgeHTML}</td>
          <td class="pts-col ${ptsClass}">${ptsLabel}</td>
        `;

        tbody.appendChild(tr);
      });
    }
  } catch (error) {
    console.error("Erreur chargement historique:", error);
  }
});
```

---

## 6. Classement Global (`Pages/classement.html`)

Récupérez le classement trié et peuplez le podium et la liste :

```javascript
document.addEventListener("DOMContentLoaded", async () => {
  try {
    const response = await fetch(`${API_URL}/rankings`);
    const data = await response.json();

    if (data.success) {
      const rankings = data.rankings;

      // 1. Gérer le Podium (Top 3)
      if (rankings.length > 0) {
        // Premier
        document.querySelector(".rank-1 .podium-avatar").textContent = rankings[0].avatar;
        document.querySelector(".rank-1 .podium-name").textContent = rankings[0].username;
        document.querySelector(".rank-1 .podium-pts").textContent = `${rankings[0].points} pts`;
      }
      if (rankings.length > 1) {
        // Second
        document.querySelector(".rank-2 .podium-avatar").textContent = rankings[1].avatar;
        document.querySelector(".rank-2 .podium-name").textContent = rankings[1].username;
        document.querySelector(".rank-2 .podium-pts").textContent = `${rankings[1].points} pts`;
      }
      if (rankings.length > 2) {
        // Troisième
        document.querySelector(".rank-3 .podium-avatar").textContent = rankings[2].avatar;
        document.querySelector(".rank-3 .podium-name").textContent = rankings[2].username;
        document.querySelector(".rank-3 .podium-pts").textContent = `${rankings[2].points} pts`;
      }

      // 2. Gérer le Tableau du classement (Rang 4+)
      const tableRows = document.querySelector(".lb-rows");
      tableRows.innerHTML = ""; // Vider les lignes mockées

      const localUser = JSON.parse(localStorage.getItem("user") || "{}");

      rankings.forEach(player => {
        const row = document.createElement("div");
        
        // Mettre en valeur la ligne de l'utilisateur connecté
        const isMe = player.id === localUser.id;
        row.className = isMe ? "lb-row lb-row-me" : "lb-row";

        row.innerHTML = `
          <span class="lb-rank">${player.rank}</span>
          <div class="lb-user">
            <div class="lb-av ${isMe ? 'av-me' : ''}">${player.avatar}</div>
            <span class="lb-pseudo">${player.username} ${isMe ? '<span class="vous-tag">Vous</span>' : ''}</span>
          </div>
          <span class="lb-pts">${player.points} pts</span>
          <span class="lb-rate good">${player.stats.successRate}%</span>
        `;

        tableRows.appendChild(row);
      });
    }
  } catch (error) {
    console.error("Erreur de récupération du classement:", error);
  }
});
```
