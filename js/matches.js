// =====================================================================
// BETZONE — matches.js  (refonte UX complète)
// =====================================================================

var allMatches   = [];   // Cache de tous les matchs chargés
var activeFilter = 'all'; // Filtre actif : 'all' | 'upcoming' | 'live' | 'finished'
var refreshTimer = null;
var REFRESH_INTERVAL = 60; // secondes
var refreshCountdown  = REFRESH_INTERVAL;

document.addEventListener('DOMContentLoaded', function () {
  updateDateBadge();
  setupFilters();
  loadMatches();
});

// ─── Date dans le header ──────────────────────────────────────────────
function updateDateBadge() {
  var badge = document.querySelector('.date-badge');
  if (!badge) return;
  badge.innerHTML =
    '<img src="../images/icons/calendar.svg" class="icon-sm" alt=""> ' +
    new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// ─── Branchement des boutons de filtre ───────────────────────────────
function setupFilters() {
  document.querySelectorAll('.cat-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.cat-btn').forEach(function (b) {
        b.classList.remove('active');
        b.classList.add('inactive');
      });
      btn.classList.add('active');
      btn.classList.remove('inactive');
      activeFilter = btn.dataset.filter || 'all';
      renderMatches();
    });
  });
}

// ─── Chargement depuis l'API ─────────────────────────────────────────
function loadMatches() {
  var grid = document.querySelector('.matches-grid');
  if (!grid) return;

  grid.innerHTML = buildSkeletons(6);

  fetch(API_URL + '/matches')
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success || !data.matches || data.matches.length === 0) {
        grid.innerHTML = '<div class="empty-state"><p>Aucun match disponible.</p></div>';
        return;
      }

      // Tri : live > upcoming > finished
      allMatches = data.matches.sort(function (a, b) {
        var order = { live: 0, upcoming: 1, finished: 2 };
        return (order[a.status] || 1) - (order[b.status] || 1);
      });

      updateFilterCounts();
      renderMatches();
      startAutoRefresh();
      updateBannerStats();
    })
    .catch(function () {
      grid.innerHTML =
        '<div class="empty-state error">' +
          '<p>Impossible de charger les matchs.</p>' +
          '<small>Vérifiez que le back-end est démarré sur <strong>http://localhost:3000</strong></small>' +
        '</div>';
    });
}

// ─── Affiche les matchs selon le filtre actif ─────────────────────────
function renderMatches() {
  var grid = document.querySelector('.matches-grid');
  var info = document.querySelector('.pagination-info');
  if (!grid) return;

  var filtered = activeFilter === 'all'
    ? allMatches
    : allMatches.filter(function (m) { return m.status === activeFilter; });

  if (filtered.length === 0) {
    grid.innerHTML =
      '<div class="empty-state">' +
        '<p>Aucun match dans cette catégorie.</p>' +
      '</div>';
    if (info) info.textContent = '0 match';
    return;
  }

  grid.innerHTML = filtered.map(buildMatchCard).join('');

  if (info) {
    var label = activeFilter === 'all' ? 'matchs au total'
              : activeFilter === 'live' ? 'match(s) en cours'
              : activeFilter === 'upcoming' ? 'match(s) à venir'
              : 'match(s) terminés';
    info.textContent = filtered.length + ' ' + label;
  }
}

// ─── Mettre à jour les badges count sur les filtres ──────────────────
function updateFilterCounts() {
  var counts = { all: allMatches.length, live: 0, upcoming: 0, finished: 0 };
  allMatches.forEach(function (m) { if (counts[m.status] !== undefined) counts[m.status]++; });

  document.querySelectorAll('.cat-btn').forEach(function (btn) {
    var f   = btn.dataset.filter || 'all';
    var cnt = counts[f] || 0;
    var badge = btn.querySelector('.filter-count');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'filter-count';
      btn.appendChild(badge);
    }
    badge.textContent = cnt;
    if (f === 'live' && cnt > 0) badge.classList.add('live-pulse');
  });
}

// ┌──────────────────────────────────────────────────────────────────┐
// │  📸  POWERPOINT — Slide : INTERFACE DYNAMIQUE (FRONTEND)        │
// │  Carte match générée selon statut : live / à venir / terminé    │
// └──────────────────────────────────────────────────────────────────┘

// ─── Construction d'une carte match ──────────────────────────────────
function buildMatchCard(match) {
  var date     = new Date(match.match_date);
  var timeStr  = date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  var today    = new Date().toDateString();
  var tomorrow = new Date(Date.now() + 86400000).toDateString();
  var dayLabel;

  if (date.toDateString() === today) {
    dayLabel = "Aujourd'hui";
  } else if (date.toDateString() === tomorrow) {
    dayLabel = 'Demain';
  } else {
    dayLabel = date.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  var homeLogo = buildTeamLogo(match.home_team_logo, match.home_team_name);
  var awayLogo = buildTeamLogo(match.away_team_logo, match.away_team_name);

  var statusBadge, centerBlock, actionBtn;

  if (match.status === 'live') {
    statusBadge = '<span class="status-badge live"><span class="live-dot"></span>En cours</span>';
    centerBlock =
      '<span class="score-text">' + match.home_score + ' - ' + match.away_score + '</span>' +
      '<span class="score-time">LIVE</span>';
    actionBtn = '<a href="pronostic.html?id=' + match.id + '" class="card-action-btn locked" disabled>Verrouillé</a>';

  } else if (match.status === 'finished') {
    statusBadge = '<span class="status-badge finished">Terminé</span>';
    centerBlock =
      '<span class="score-text">' + match.home_score + ' - ' + match.away_score + '</span>' +
      '<span class="time-label">FT</span>';
    actionBtn = '<button class="card-action-btn disabled" disabled>Terminé</button>';

  } else {
    statusBadge = '<span class="status-badge upcoming">À venir</span>';
    centerBlock =
      '<span class="time-text">' + timeStr + '</span>' +
      '<span class="time-label">' + dayLabel + '</span>';
    actionBtn = '<a href="pronostic.html?id=' + match.id + '" class="card-action-btn">Pronostiquer →</a>';
  }

  return (
    '<div class="match-card' + (match.status === 'live' ? ' match-card-live' : '') + '">' +
      '<div class="card-header">' +
        '<span class="league-badge">🏆 Ligue 1</span>' +
        statusBadge +
      '</div>' +
      '<div class="teams-area">' +
        '<div class="team">' +
          homeLogo +
          '<p class="team-name">' + match.home_team_name + '</p>' +
        '</div>' +
        '<div class="score-center">' + centerBlock + '</div>' +
        '<div class="team">' +
          awayLogo +
          '<p class="team-name">' + match.away_team_name + '</p>' +
        '</div>' +
      '</div>' +
      actionBtn +
    '</div>'
  );
}

// ─── Logo ou fallback texte ───────────────────────────────────────────
function buildTeamLogo(logoUrl, teamName) {
  if (logoUrl) {
    return (
      '<div class="team-logo-wrap">' +
        '<img class="team-logo-img" src="' + logoUrl + '" alt="' + teamName + '" ' +
          'onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'">' +
        '<div class="team-badge" style="display:none">' + makeAbbr(teamName) + '</div>' +
      '</div>'
    );
  }
  return '<div class="team-badge">' + makeAbbr(teamName) + '</div>';
}

// ─── Squelettes de chargement ─────────────────────────────────────────
function buildSkeletons(count) {
  var html = '';
  for (var i = 0; i < count; i++) {
    html +=
      '<div class="match-card skeleton">' +
        '<div class="skel-line short"></div>' +
        '<div class="skel-teams">' +
          '<div class="skel-circle"></div>' +
          '<div class="skel-score"></div>' +
          '<div class="skel-circle"></div>' +
        '</div>' +
        '<div class="skel-line"></div>' +
      '</div>';
  }
  return html;
}

// ─── Auto-refresh toutes les 60 secondes ─────────────────────────────
function startAutoRefresh() {
  if (refreshTimer) clearInterval(refreshTimer); // Eviter les doublons
  refreshCountdown = REFRESH_INTERVAL;
  updateRefreshBadge();

  refreshTimer = setInterval(function () {
    refreshCountdown--;
    updateRefreshBadge();
    if (refreshCountdown <= 0) {
      refreshCountdown = REFRESH_INTERVAL;
      loadMatches();
    }
  }, 1000);
}

function updateRefreshBadge() {
  var badge = document.getElementById('refresh-badge');
  if (!badge) return;
  badge.textContent = 'Màj dans ' + refreshCountdown + 's';
}

// ─── Mise à jour du banner ────────────────────────────────────────────
function updateBannerStats() {
  var live     = allMatches.filter(function (m) { return m.status === 'live'; }).length;
  var upcoming = allMatches.filter(function (m) { return m.status === 'upcoming'; }).length;
  var liveEl = document.getElementById('bannerLive');
  var upEl   = document.getElementById('bannerUpcoming');
  if (liveEl) liveEl.textContent = live;
  if (upEl)   upEl.textContent   = upcoming;

  // Mise à jour de la date dans le header
  var todaySpan = document.getElementById('todayDate');
  if (todaySpan) {
    todaySpan.textContent = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }
}

// ─── Abréviation 2-3 lettres ─────────────────────────────────────────
function makeAbbr(name) {
  if (!name) return '???';
  var words = name.split(' ');
  if (words.length === 1) return name.substring(0, 3).toUpperCase();
  return words.filter(function (w) { return w.length > 1; })
    .map(function (w) { return w[0]; })
    .join('').substring(0, 3).toUpperCase();
}
