// =====================================================================
// BETZONE — pronostic.js
// Gère la page de pronostic : chargement du match et soumission via API.
// Chargé uniquement sur pronostic.html
// Note : API_URL, getToken(), getUser() sont définis dans auth.js
// =====================================================================

// ─── Données de secours pour les liens statiques (?match=psg-om) ─────
// Utilisées seulement si la page est ouverte sans identifiant de BDD (?id=)
var MATCH_FALLBACK = {
  'psg-om':         { team1: 'Paris SG',  badge1: 'PSG', team2: 'Marseille',   badge2: 'OM',  league: 'Ligue 1', datetime: 'Mardi 2 Juillet 2026 · 21:00',    color1: '#004170', color2: '#00A8E0' },
  'nice-monaco':    { team1: 'Nice',       badge1: 'NIC', team2: 'Monaco',      badge2: 'ASM', league: 'Ligue 1', datetime: 'Mercredi 3 Juillet 2026 · 18:30', color1: '#D50032', color2: '#E31837' },
  'lyon-lille':     { team1: 'Lyon',       badge1: 'OL',  team2: 'Lille',       badge2: 'LIL', league: 'Ligue 1', datetime: 'Mercredi 3 Juillet 2026 · 20:00', color1: '#003399', color2: '#FF0000' },
  'brest-strasbourg': { team1: 'Brest',   badge1: 'BST', team2: 'Strasbourg',  badge2: 'RCS', league: 'Ligue 1', datetime: 'Jeudi 4 Juillet 2026 · 19:00',    color1: '#EE2D22', color2: '#0052A1' },
  'renne-lens':     { team1: 'Rennes',     badge1: 'REN', team2: 'Lens',        badge2: 'RCL', league: 'Ligue 1', datetime: 'Jeudi 4 Juillet 2026 · 21:00',    color1: '#CC0000', color2: '#FFD700' }
};

// ─── Variables d'état ─────────────────────────────────────────────────
var selectedChoice  = null; // 'home_win', 'draw' ou 'away_win'
var selectedStake   = null; // 5 ou 10
var currentMatchId  = null; // ID BDD du match (quand on vient de matches.js)
var currentMatch    = null; // Objet match courant

// ─── Initialisation ───────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  var urlParams = new URLSearchParams(window.location.search);
  var matchId   = urlParams.get('id');    // Paramètre depuis matches.js dynamique
  var matchKey  = urlParams.get('match'); // Paramètre depuis anciens liens statiques

  if (matchId) {
    // Charger les données du match depuis l'API avec l'ID BDD
    loadMatchFromApi(matchId);
  } else if (matchKey && MATCH_FALLBACK[matchKey]) {
    // Mode fallback : données locales statiques (sans connexion BDD)
    currentMatch = MATCH_FALLBACK[matchKey];
    renderMatchInfo(currentMatch);
  } else {
    document.querySelector('.match-banner').innerHTML =
      '<p style="text-align:center;color:#e74c3c;padding:40px;">Match introuvable. ' +
      '<a href="matches.html">Retour aux matchs</a></p>';
  }
});

// ─── Charger un match depuis l'API ───────────────────────────────────
function loadMatchFromApi(matchId) {
  // GET /api/matches/:id
  fetch(API_URL + '/matches/' + matchId)
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success) throw new Error(data.message || 'Match introuvable');

      var m = data.match;
      currentMatchId = m.id;

      // Formater la date et l'heure d'affichage
      var matchDate = new Date(m.match_date);
      var dateStr   = matchDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      var timeStr   = matchDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

      // Construire l'objet match pour l'affichage
      currentMatch = {
        team1:    m.home_team_name,
        badge1:   makeAbbr(m.home_team_name),
        logo1:    m.home_team_logo || null,
        team2:    m.away_team_name,
        badge2:   makeAbbr(m.away_team_name),
        logo2:    m.away_team_logo || null,
        league:   'Ligue 1',
        datetime: dateStr + ' · ' + timeStr,
        status:   m.status
      };

      renderMatchInfo(currentMatch);

      // Bloquer les interactions si le match n'est plus "à venir"
      if (m.status === 'finished') {
        blockPrediction('Ce match est terminé. Vous ne pouvez plus pronostiquer.');
      } else if (m.status === 'live') {
        blockPrediction('Ce match est en cours. Les pronostics sont verrouillés.');
      }
    })
    .catch(function (err) {
      document.querySelector('.match-banner').innerHTML =
        '<p style="text-align:center;color:#e74c3c;padding:40px;">Erreur : ' + err.message + '</p>';
    });
}

// ─── Afficher les informations du match dans la page ─────────────────
function renderMatchInfo(m) {
  var t1Name  = document.getElementById('team1Name');
  var t2Name  = document.getElementById('team2Name');
  var b1      = document.getElementById('badge1');
  var b2      = document.getElementById('badge2');
  var logo1   = document.getElementById('logo1');
  var logo2   = document.getElementById('logo2');
  var league  = document.getElementById('leagueName');
  var dt      = document.getElementById('matchDatetime');
  var bc      = document.getElementById('bcTeams');
  var label1  = document.getElementById('choiceLabel1');
  var label2  = document.getElementById('choiceLabel2');

  if (t1Name) t1Name.textContent = m.team1;
  if (t2Name) t2Name.textContent = m.team2;

  // Afficher logo ou fallback texte
  if (logo1) {
    if (m.logo1) {
      logo1.innerHTML = '<img src="' + m.logo1 + '" alt="' + m.team1 + '" class="prono-team-logo" onerror="this.parentNode.innerHTML=\'<span>' + m.badge1 + '</span>\'">';
    } else if (b1) {
      b1.textContent = m.badge1;
    }
  }
  if (logo2) {
    if (m.logo2) {
      logo2.innerHTML = '<img src="' + m.logo2 + '" alt="' + m.team2 + '" class="prono-team-logo" onerror="this.parentNode.innerHTML=\'<span>' + m.badge2 + '</span>\'">';
    } else if (b2) {
      b2.textContent = m.badge2;
    }
  }
  if (league) league.textContent  = m.league;
  if (dt)     dt.textContent      = m.datetime;
  if (bc)     bc.textContent      = m.team1 + ' VS ' + m.team2;
  if (label1) label1.textContent  = 'Victoire ' + m.team1;
  if (label2) label2.textContent  = 'Victoire ' + m.team2;
  document.title = 'BetZone · ' + m.team1 + ' vs ' + m.team2;
}

// ─── Bloquer les choix si le match n'est plus pronosticable ──────────
function blockPrediction(message) {
  document.querySelectorAll('.choice-card').forEach(function (c) {
    c.style.opacity        = '0.5';
    c.style.pointerEvents  = 'none';
  });
  document.querySelectorAll('.stake-btn').forEach(function (b) {
    b.disabled = true;
  });
  var btn  = document.getElementById('validateBtn');
  if (btn) btn.disabled = true;
  var note = document.querySelector('.ticket-footer-note');
  if (note) note.textContent = message;
}

// ─── Sélectionner un pronostic (1 / X / 2) ───────────────────────────
// Appelée via onclick="selectChoice(this)" dans le HTML
function selectChoice(el) {
  document.querySelectorAll('.choice-card').forEach(function (c) { c.classList.remove('selected'); });
  el.classList.add('selected');
  selectedChoice = el.dataset.value;

  var labelMap = {
    home_win: currentMatch ? 'Victoire ' + currentMatch.team1 : 'Victoire équipe 1',
    draw:     'Match nul',
    away_win: currentMatch ? 'Victoire ' + currentMatch.team2 : 'Victoire équipe 2'
  };
  var predText = document.getElementById('predictionText');
  var dot      = document.querySelector('.dot-indicator');
  if (predText) predText.textContent = labelMap[selectedChoice];
  if (dot)      dot.style.background = '#ff6b2b';
  updateGain();
  checkValid();
}

// ─── Sélectionner une mise (5 ou 10 pts) ─────────────────────────────
// Appelée via onclick="selectStake(5)" dans le HTML
function selectStake(pts) {
  document.querySelectorAll('.stake-btn').forEach(function (b) { b.classList.remove('active'); });
  var stakeBtn = document.getElementById('stake' + pts);
  if (stakeBtn) stakeBtn.classList.add('active');
  selectedStake = pts;
  updateGain();
  checkValid();
}

// ─── Mettre à jour l'affichage du gain potentiel ─────────────────────
function updateGain() {
  var gainEl = document.getElementById('gainValue');
  if (!gainEl) return;
  if (selectedStake) {
    gainEl.textContent = (selectedStake * 2) + ' pts si victoire';
    gainEl.classList.add('has-value');
  } else {
    gainEl.textContent = '— pts si victoire';
    gainEl.classList.remove('has-value');
  }
}

// ─── Activer/désactiver le bouton valider ────────────────────────────
function checkValid() {
  var btn = document.getElementById('validateBtn');
  if (!btn) return;
  if (selectedChoice && selectedStake) {
    btn.disabled = false;
    btn.classList.add('ready');
  } else {
    btn.disabled = true;
    btn.classList.remove('ready');
  }
}

// ─── Soumettre le pronostic à l'API ──────────────────────────────────
// Appelée via onclick="submitPronostic()" dans le HTML
function submitPronostic() {
  if (!selectedChoice || !selectedStake) return;

  var token = getToken(); // Fonction définie dans auth.js

  // Si pas de token JWT → rediriger vers la connexion
  if (!token) {
    alert('Vous devez être connecté pour pronostiquer.');
    window.location.href = 'login.html';
    return;
  }

  // Mode statique (pas d'ID BDD) : juste afficher la confirmation visuelle
  if (!currentMatchId) {
    showConfirmOverlay();
    return;
  }

  var validateBtn = document.getElementById('validateBtn');
  if (validateBtn) {
    validateBtn.disabled    = true;
    validateBtn.textContent = 'Envoi en cours...';
  }

  // POST /api/predictions
  fetch(API_URL + '/predictions', {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': 'Bearer ' + token // Envoyer le token JWT dans le header
    },
    body: JSON.stringify({
      matchId:    currentMatchId,
      prediction: selectedChoice,
      stake:      selectedStake
    })
  })
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      // Mettre à jour les points de l'utilisateur dans le localStorage
      var user = getUser();
      if (user && data.remainingPoints !== undefined) {
        user.points = data.remainingPoints;
        localStorage.setItem('bz_user', JSON.stringify(user));
      }
      showConfirmOverlay();
    } else {
      alert(data.message || "Erreur lors de l'enregistrement du pronostic.");
      if (validateBtn) {
        validateBtn.disabled = false;
        validateBtn.classList.add('ready');
        validateBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> Valider mon pronostic';
      }
    }
  })
  .catch(function () {
    alert('Impossible de contacter le serveur. Vérifiez que le back-end est démarré.');
    if (validateBtn) {
      validateBtn.disabled = false;
      validateBtn.classList.add('ready');
      validateBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> Valider mon pronostic';
    }
  });
}

// ─── Afficher l'overlay de confirmation ──────────────────────────────
function showConfirmOverlay() {
  var labelMap = {
    home_win: currentMatch ? 'Victoire ' + currentMatch.team1 : 'Victoire équipe 1',
    draw:     'Match nul',
    away_win: currentMatch ? 'Victoire ' + currentMatch.team2 : 'Victoire équipe 2'
  };
  var overlay    = document.getElementById('confirmOverlay');
  var confirmMsg = document.getElementById('confirmMsg');
  if (confirmMsg) {
    confirmMsg.innerHTML =
      '<strong>' + labelMap[selectedChoice] + '</strong><br>' +
      selectedStake + ' pts misés · gain potentiel <strong>' + (selectedStake * 2) + ' pts</strong>';
  }
  if (overlay) overlay.classList.add('show');
}

// ─── Fermer l'overlay et retourner aux matchs ────────────────────────
// Appelée via onclick="closeConfirm()" dans le HTML
function closeConfirm() {
  var overlay = document.getElementById('confirmOverlay');
  if (overlay) overlay.classList.remove('show');
  window.location.href = 'matches.html';
}

// ─── Utilitaire : abbréviation 3 lettres d'un nom d'équipe ──────────
function makeAbbr(name) {
  if (!name) return '???';
  var words = name.split(' ');
  if (words.length === 1) return name.substring(0, 3).toUpperCase();
  return words.map(function (w) { return w[0]; }).join('').substring(0, 3).toUpperCase();
}
