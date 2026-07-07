/* choix */
var selectedChoice = null;
var selectedStake = null;
var currentMatchId = null;
var currentMatch = null;

/* start */
document.addEventListener('DOMContentLoaded', function () {
  var matchId = getMatchIdFromUrl();

  if (matchId) {
  /* API match avec l'id bdd */
    loadMatchFromApi(matchId);
  } else {
    document.querySelector('.match-banner').innerHTML =
      '<p style="text-align:center;color:#e74c3c;padding:40px;">Match introuvable. ' +
      '<a href="matches.html">Retour aux matchs</a></p>';
  }
});

/* lit le param "id" dans l'url (ex: pronostic.html?id=42) */
function getMatchIdFromUrl() {
  var search = window.location.search; // "?id=42"
  if (!search) return null;

  var pairs = search.substring(1).split('&');
  for (var i = 0; i < pairs.length; i++) {
    var pair = pairs[i].split('=');
    if (pair[0] === 'id') {
      return pair[1];
    }
  }
  return null;
}

  /* charge match bdd */
function loadMatchFromApi(matchId) {
  /* GET /api/matches/:id */
  fetch(API_URL + '/matches/' + matchId)
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success) throw new Error(data.message || 'Match introuvable');

      var m = data.match;
      currentMatchId = m.id;

      var matchDate = new Date(m.match_date);
      var dateStr = formatLongDate(matchDate);
      var timeStr = formatTime(matchDate);

      /*  objet match  */
      currentMatch = {
        team1: m.home_team_name,
        badge1: makeAbbr(m.home_team_name),
        logo1: m.home_team_logo || null,
        team2: m.away_team_name,
        badge2: makeAbbr(m.away_team_name),
        logo2: m.away_team_logo || null,
        league: 'Ligue 1',
        datetime: dateStr + ' · ' + timeStr,
        status: m.status
      };

      renderMatchInfo(currentMatch);

      /* si match pas dispo = bloqué  */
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

/*  info match (équipe logo etc)  */
function renderMatchInfo(m) {
  var t1Name = document.getElementById('team1Name');
  var t2Name = document.getElementById('team2Name');
  var b1 = document.getElementById('badge1');
  var b2 = document.getElementById('badge2');
  var logo1 = document.getElementById('logo1');
  var logo2 = document.getElementById('logo2');
  var league = document.getElementById('leagueName');
  var dt = document.getElementById('matchDatetime');
  var bc = document.getElementById('bcTeams');
  var label1 = document.getElementById('choiceLabel1');
  var label2 = document.getElementById('choiceLabel2');

  if (t1Name) t1Name.textContent = m.team1;
  if (t2Name) t2Name.textContent = m.team2;

  /* logo */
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
  if (league) league.textContent = m.league;
  if (dt) dt.textContent = m.datetime;
  if (bc) bc.textContent = m.team1 + ' VS ' + m.team2;
  if (label1) label1.textContent = 'Victoire ' + m.team1;
  if (label2) label2.textContent = 'Victoire ' + m.team2;
  document.title = 'BetZone · ' + m.team1 + ' vs ' + m.team2;
}

/*  prono bloquer */
function blockPrediction(message) {
  document.querySelectorAll('.choice-card').forEach(function (c) {
    c.style.opacity = '0.5';
    c.style.pointerEvents = 'none';
  });
  document.querySelectorAll('.stake-btn').forEach(function (b) {
    b.disabled = true;
  });
  var btn = document.getElementById('validateBtn');
  if (btn) btn.disabled = true;
  var note = document.querySelector('.ticket-footer-note');
  if (note) note.textContent = message;
}

/*  pronostic / Mise / gain / valider */
function selectChoice(el) {
  document.querySelectorAll('.choice-card').forEach(function (c) { c.classList.remove('selected'); });
  el.classList.add('selected');
  selectedChoice = el.dataset.value;

  var labelMap = {
    home_win: currentMatch ? 'Victoire ' + currentMatch.team1 : 'Victoire équipe 1',
    draw: 'Match nul',
    away_win: currentMatch ? 'Victoire ' + currentMatch.team2 : 'Victoire équipe 2'
  };
  var predText = document.getElementById('predictionText');
  var dot = document.querySelector('.dot-indicator');
  if (predText) predText.textContent = labelMap[selectedChoice];
  if (dot) dot.style.background = '#ff6b2b';
  updateGain();
  checkValid();
}


function selectStake(pts) {
  document.querySelectorAll('.stake-btn').forEach(function (b) { b.classList.remove('active'); });
  var stakeBtn = document.getElementById('stake' + pts);
  if (stakeBtn) stakeBtn.classList.add('active');
  selectedStake = pts;
  updateGain();
  checkValid();
}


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

/* envoi prono a l'API */

function submitPronostic() {
  if (!selectedChoice || !selectedStake) return;

  var token = getToken();

  /* pas token JWT = page connec */
  if (!token) {
    alert('Vous devez être connecté pour pronostiquer.');
    window.location.href = 'login.html';
    return;
  }

  var validateBtn = document.getElementById('validateBtn');
  if (validateBtn) {
    validateBtn.disabled = true;
    validateBtn.textContent = 'Envoi en cours...';
  }

  /* POST /api/predictions  */
  fetch(API_URL + '/predictions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token
    },
    body: JSON.stringify({
      matchId: currentMatchId,
      prediction: selectedChoice,
      stake: selectedStake
    })
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.success) {
        /* mettre a jours points local storage  */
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

/* overlay de confirmation */
function showConfirmOverlay() {
  var labelMap = {
    home_win: currentMatch ? 'Victoire ' + currentMatch.team1 : 'Victoire équipe 1',
    draw: 'Match nul',
    away_win: currentMatch ? 'Victoire ' + currentMatch.team2 : 'Victoire équipe 2'
  };
  var overlay = document.getElementById('confirmOverlay');
  var confirmMsg = document.getElementById('confirmMsg');
  if (confirmMsg) {
    confirmMsg.innerHTML =
      '<strong>' + labelMap[selectedChoice] + '</strong><br>' +
      selectedStake + ' pts misés · gain potentiel <strong>' + (selectedStake * 2) + ' pts</strong>';
  }
  if (overlay) overlay.classList.add('show');
}

function closeConfirm() {
  var overlay = document.getElementById('confirmOverlay');
  if (overlay) overlay.classList.remove('show');
  window.location.href = 'matches.html';
}
