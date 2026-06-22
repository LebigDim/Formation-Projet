// =====================================================================
// BETZONE — home.js
// Charge les matchs du moment depuis l'API pour la page d'accueil.
// =====================================================================

var API_URL = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', function () {
  adjustHeaderHome();
  loadHomeMatches();

  // Boutons hero
  var btnStart = document.querySelector('.btn-white');
  var btnWatch = document.querySelector('.btn-orange');
  if (btnStart) btnStart.onclick = function () { window.location.href = 'register.html'; };
  if (btnWatch) btnWatch.onclick = function () { window.location.href = 'matches.html'; };
});

// ─── Header dynamique (connecté / non connecté) ───────────────────
function adjustHeaderHome() {
  var token = localStorage.getItem('bz_token');
  var user  = localStorage.getItem('bz_user') ? JSON.parse(localStorage.getItem('bz_user')) : null;
  var authDiv = document.querySelector('.auth');
  if (!authDiv) return;

  if (token && user) {
    var avatar = ((user.username || 'JO')[0] + ((user.username || 'JO')[1] || '')).toUpperCase();
    authDiv.outerHTML =
      '<div class="auth-user" style="display:flex;align-items:center;gap:12px;">' +
        '<div class="points-badge" style="background:#fff2ea;color:#ff6b2b;padding:8px 16px;border-radius:20px;font-weight:700;font-size:14px;display:flex;align-items:center;gap:6px;">' +
          '<img src="images/icons/lightning.svg" style="width:15px;height:15px;" alt="">' +
          '<span>' + (user.points || 0) + ' pts</span>' +
        '</div>' +
        '<a href="Pages/profil.html" style="background:#eaeaea;color:#666;width:38px;height:38px;border-radius:50%;display:flex;justify-content:center;align-items:center;font-weight:700;font-size:14px;text-decoration:none;">' + avatar + '</a>' +
      '</div>';
  }
}

// ─── Charger 3 matchs depuis l'API ───────────────────────────────
function loadHomeMatches() {
  var grid = document.querySelector('.matches');
  if (!grid) return;

  fetch(API_URL + '/matches')
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success || !data.matches || data.matches.length === 0) return;

      // Prendre en priorité : live > upcoming > finished
      var live     = data.matches.filter(function (m) { return m.status === 'live'; });
      var upcoming = data.matches.filter(function (m) { return m.status === 'upcoming'; });
      var finished = data.matches.filter(function (m) { return m.status === 'finished'; });

      var selected = live.concat(upcoming).concat(finished).slice(0, 3);

      grid.innerHTML = selected.map(function (m) { return buildHomeCard(m); }).join('');
    })
    .catch(function () {
      // silencieux — la home reste lisible sans l'API
    });
}

function buildHomeCard(m) {
  var date    = new Date(m.match_date);
  var timeStr = date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' · ' +
                date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  var statusLabel = m.status === 'live' ? 'En cours' : m.status === 'finished' ? 'Terminé' : 'À venir';
  var statusStyle = m.status === 'live'
    ? 'background:#ffebeb;color:#ff4d4d;'
    : m.status === 'finished'
    ? 'background:#2b2b2b;color:#fff;'
    : 'background:#e2e2e2;color:#666;';

  var homeImg = m.home_team_logo
    ? '<img src="' + m.home_team_logo + '" alt="' + m.home_team_name + '" style="width:54px;height:54px;object-fit:contain;" onerror="this.style.display=\'none\'">'
    : '<div style="width:54px;height:54px;border-radius:50%;background:#1c2434;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">' + abbr(m.home_team_name) + '</div>';

  var awayImg = m.away_team_logo
    ? '<img src="' + m.away_team_logo + '" alt="' + m.away_team_name + '" style="width:54px;height:54px;object-fit:contain;" onerror="this.style.display=\'none\'">'
    : '<div style="width:54px;height:54px;border-radius:50%;background:#1c2434;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">' + abbr(m.away_team_name) + '</div>';

  var center = m.status === 'upcoming'
    ? '<strong style="color:#bbb;font-size:14px;font-weight:600;flex:0;padding:0 10px;">VS</strong>'
    : '<strong style="color:#333;font-size:22px;font-weight:800;flex:0;padding:0 10px;">' + m.home_score + ' - ' + m.away_score + '</strong>';

  var btn = m.status === 'finished'
    ? '<button class="predict-btn" disabled style="opacity:0.5;cursor:not-allowed;">Terminé</button>'
    : '<a href="Pages/pronostic.html?id=' + m.id + '" class="predict-btn" style="text-decoration:none;display:flex;justify-content:center;align-items:center;">Pronostiquer →</a>';

  return (
    '<div class="match-card">' +
      '<div class="card-header">' +
        '<span class="league"><img src="images/icons/trophy.svg" class="icon-xs" alt=""> Ligue 1</span>' +
        '<span class="status" style="' + statusStyle + 'padding:4px 12px;border-radius:15px;font-size:11px;font-weight:700;">' + statusLabel + '</span>' +
      '</div>' +
      '<div class="teams">' +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;flex:1;">' + homeImg + '<p>' + m.home_team_name + '</p></div>' +
        center +
        '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;flex:1;">' + awayImg + '<p>' + m.away_team_name + '</p></div>' +
      '</div>' +
      '<p class="date"><img src="images/icons/calendar.svg" class="icon-xs" alt=""> ' + timeStr + '</p>' +
      btn +
    '</div>'
  );
}

function abbr(name) {
  if (!name) return '?';
  var w = name.split(' ');
  return w.length === 1 ? name.substring(0, 3).toUpperCase()
    : w.filter(function(x){ return x.length > 1; }).map(function(x){ return x[0]; }).join('').substring(0, 3).toUpperCase();
}
