// admin.js — Panneau d'administration BetZone

document.addEventListener('DOMContentLoaded', function () {

  // Vérifier que l'utilisateur est admin
  var user = getUser();
  if (!user || !user.is_admin) {
    window.location.href = 'Index.html';
    return;
  }

  // Afficher les initiales admin
  var avatar = document.getElementById('adminAvatar');
  if (avatar && user.username) {
    avatar.textContent = user.username.substring(0, 2).toUpperCase();
  }

  var currentFilter = 'upcoming';
  loadStats();
  loadMatches(currentFilter);

  // Gestion des onglets de filtre
  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      loadMatches(currentFilter);
    });
  });
});

// Charger les stats globales
function loadStats() {
  fetch(API_URL + '/admin/stats', {
    headers: { 'Authorization': 'Bearer ' + getToken() }
  })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (data.success) {
        document.getElementById('statPending').textContent = data.stats.pendingPredictions;
        document.getElementById('statMatches').textContent = data.stats.totalMatches;
      }
    })
    .catch(function () {});
}

// Charger la liste des matchs
function loadMatches(filter) {
  var list = document.getElementById('matchesList');
  list.innerHTML = '<div class="loading-state">Chargement...</div>';

  fetch(API_URL + '/admin/matches', {
    headers: { 'Authorization': 'Bearer ' + getToken() }
  })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (!data.success) { list.innerHTML = '<div class="empty-state">Erreur de chargement.</div>'; return; }

      var matches = data.matches;
      if (filter !== 'all') {
        matches = matches.filter(function (m) { return m.status === filter; });
      }

      if (matches.length === 0) {
        list.innerHTML = '<div class="empty-state">Aucun match dans cette catégorie.</div>';
        return;
      }

      list.innerHTML = matches.map(function (m) { return buildMatchCard(m); }).join('');
    })
    .catch(function () {
      list.innerHTML = '<div class="empty-state">Impossible de charger les matchs.</div>';
    });
}

// Construire la carte d'un match
function buildMatchCard(match) {
  var date = new Date(match.match_date);
  var dateStr = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  var timeStr = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  var statusLabel = { upcoming: 'À venir', live: 'En cours', finished: 'Terminé' }[match.status] || match.status;
  var statusClass = 'status-' + match.status;

  var scoreSection = '';
  if (match.status === 'finished') {
    scoreSection = '<div class="score-display">' + match.home_score + ' - ' + match.away_score + '<span class="score-final"> · Terminé</span></div>';
  } else {
    scoreSection = '<form class="score-form" onsubmit="submitScore(event, ' + match.id + ')">'
      + '<div class="score-inputs">'
      + '<div class="score-team">'
      + '<label>' + match.home_team_name + '</label>'
      + '<input type="number" name="home_score" min="0" max="99" placeholder="0" required>'
      + '</div>'
      + '<span class="score-sep">—</span>'
      + '<div class="score-team">'
      + '<label>' + match.away_team_name + '</label>'
      + '<input type="number" name="away_score" min="0" max="99" placeholder="0" required>'
      + '</div>'
      + '</div>'
      + '<button type="submit" class="btn-validate">Valider le score</button>'
      + '</form>';
  }

  return '<div class="match-admin-card" data-id="' + match.id + '">'
    + '<div class="match-admin-header">'
    + '<span class="match-date-tag">' + dateStr + ' · ' + timeStr + '</span>'
    + '<span class="match-status-tag ' + statusClass + '">' + statusLabel + '</span>'
    + '</div>'
    + '<div class="match-teams">'
    + '<span class="team-name">' + match.home_team_name + '</span>'
    + '<span class="vs-badge">VS</span>'
    + '<span class="team-name">' + match.away_team_name + '</span>'
    + '</div>'
    + scoreSection
    + '</div>';
}

// Soumettre le score d'un match
function submitScore(event, matchId) {
  event.preventDefault();
  var form = event.target;
  var homeScore = form.home_score.value;
  var awayScore = form.away_score.value;
  var btn = form.querySelector('.btn-validate');

  btn.disabled = true;
  btn.textContent = 'Envoi...';

  fetch(API_URL + '/admin/matches/' + matchId, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + getToken()
    },
    body: JSON.stringify({ home_score: Number(homeScore), away_score: Number(awayScore) })
  })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (data.success) {
        showToast('Score enregistré ! Points redistribués.', 'success');
        loadStats();
        loadMatches(document.querySelector('.tab-btn.active').dataset.filter);
      } else {
        showToast(data.message || 'Erreur lors de la mise à jour.', 'error');
        btn.disabled = false;
        btn.textContent = 'Valider le score';
      }
    })
    .catch(function () {
      showToast('Erreur réseau.', 'error');
      btn.disabled = false;
      btn.textContent = 'Valider le score';
    });
}

// Afficher un message temporaire
function showToast(message, type) {
  var toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast ' + type;
  setTimeout(function () { toast.className = 'toast hidden'; }, 3500);
}
