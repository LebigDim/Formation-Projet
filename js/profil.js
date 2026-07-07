
document.addEventListener('DOMContentLoaded', function () {
  loadProfile();
  loadPredictionHistory();
  loadRank();
});

/* Profil = API */
function loadProfile() {
  var token = getToken();
  if (!token) return;

  /* GET  //(JWT) */
  fetch(API_URL + '/auth/me', {
    headers: { 'Authorization': 'Bearer ' + token }
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success) return;

      var user = data.user;

      /*  refresh localStorage avec Back */ 
      var stored = getUser() || {};
      localStorage.setItem('bz_user', JSON.stringify(Object.assign(stored, user)));

      /* avatar  */
      var avatar = getInitials(user.username);

      /* carte gauche */
      var profileAvatar = document.querySelector('.profile-avatar');
      if (profileAvatar) profileAvatar.textContent = avatar;

      var profileName = document.querySelector('.profile-name');
      if (profileName) profileName.textContent = user.username;

      var ptsNum = document.querySelector('.pts-num');
      if (ptsNum) ptsNum.textContent = user.points;

      /* cartes droite  */
      var statCards = document.querySelectorAll('.stat-card');
      statCards.forEach(function (card) {
        var desc = card.querySelector('.stat-desc');
        var num = card.querySelector('.stat-num');
        if (!desc || !num || !user.stats) return;

        if (desc.textContent.indexOf('joués') !== -1) {
          num.textContent = user.stats.totalPlayed;
        } else if (desc.textContent.indexOf('bons') !== -1) {
          num.textContent = user.stats.totalWins;
        } else if (desc.textContent.indexOf('réussite') !== -1) {
          num.textContent = user.stats.successRate + '%';
        } else if (desc.textContent.indexOf('totaux') !== -1) {
          num.textContent = user.points;
        }
      });

      /* stat / points etc MAJ  */
      var ptsBadge = document.querySelector('.points-badge span:last-child');
      if (ptsBadge) ptsBadge.textContent = user.points + ' pts';
      var headerAvatar = document.querySelector('.avatar-circle');
      if (headerAvatar) headerAvatar.textContent = avatar;

      var bannerPts = document.getElementById('bannerPts');
      var bannerRate = document.getElementById('bannerRate');
      if (bannerPts) bannerPts.textContent = (user.points || 0).toLocaleString('fr-FR');
      if (bannerRate && user.stats) bannerRate.textContent = user.stats.successRate + '%';
    })
    .catch(function (err) {
      console.error('[Profil] Erreur chargement profil :', err);
    });
}

/* rang classement badge */
function loadRank() {
  var user = getUser();
  if (!user) return;

  fetch(API_URL + '/rankings')
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success || !data.rankings) return;

      var me = data.rankings.find(function (p) { return p.username === user.username; });
      if (!me) return;


      var rankBadge = document.querySelector('.profile-rank-badge span:last-child');
      if (rankBadge) {
        var label = me.rank <= 3 ? 'Champion' : me.rank <= 10 ? 'Expert' : me.rank <= 25 ? 'Confirmé' : 'Débutant';
        rankBadge.textContent = label + ' · Rang #' + me.rank;
      }
    })
    .catch(function () { });
}

/* prono historqiue */
function loadPredictionHistory() {
  var token = getToken();
  if (!token) return;

  var tbody = document.querySelector('.history-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#aaa;padding:20px;">Chargement...</td></tr>';

  /* GET /api/predictions/me  */
  fetch(API_URL + '/predictions/me', {
    headers: { 'Authorization': 'Bearer ' + token }
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success) return;

      if (data.predictions.length === 0) {
        tbody.innerHTML =
          '<tr><td colspan="4" style="text-align:center;color:#aaa;padding:20px;">' +
          'Aucun pronostic enregistré pour le moment.' +
          '</td></tr>';
        return;
      }

      tbody.innerHTML = '';

      /*  5 prono */
      data.predictions.slice(0, 5).forEach(function (pred) {
        var labelMap = {
          home_win: 'Victoire ' + pred.home_team_name,
          draw: 'Match nul',
          away_win: 'Victoire ' + pred.away_team_name
        };

        var isPending = pred.prediction_status === 'pending';
        var isWin = pred.prediction_status === 'win';

        var resultBadge, pointsDisplay;

        /* badge résultat : réussi / perdu / attente / points gagnés */
        if (isPending) {
          resultBadge = '<span class="result-badge" style="background:#f39c12;color:#fff;padding:2px 10px;border-radius:20px;font-size:0.78rem;">En attente</span>';
          pointsDisplay = '<span style="color:#f39c12;">—</span>';
        } else if (isWin) {
          resultBadge = '<span class="result-badge correct">✓ Réussi</span>';
          pointsDisplay = '<span class="pts-col plus">+' + pred.points_won + '</span>';
        } else {
          resultBadge = '<span class="result-badge incorrect">✗ Perdu</span>';
          pointsDisplay = '<span class="pts-col zero">+0</span>';
        }

        var matchLabel = pred.home_team_name + ' vs ' + pred.away_team_name;
        var choiceLabel = labelMap[pred.user_choice] || pred.user_choice;

        tbody.innerHTML +=
          '<tr>' +
          '<td><span class="match-rank"><img src="../images/icons/trophy.svg" class="icon-xs" alt=""></span>' +
          '<strong>' + matchLabel + '</strong></td>' +
          '<td>' + choiceLabel + '</td>' +
          '<td>' + resultBadge + '</td>' +
          '<td>' + pointsDisplay + '</td>' +
          '</tr>';
      });
    })
    .catch(function (err) {
      console.error('[Profil] Erreur chargement historique :', err);
      tbody.innerHTML =
        '<tr><td colspan="4" style="text-align:center;color:#e74c3c;padding:20px;">' +
        'Erreur lors du chargement de l\'historique.' +
        '</td></tr>';
    });
}
