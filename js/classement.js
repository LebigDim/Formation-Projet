// =====================================================================
// BETZONE — classement.js
// Charge et affiche le classement des joueurs depuis l'API.
// Chargé uniquement sur classement.html
// Note : API_URL, getUser() sont définis dans auth.js
// =====================================================================

document.addEventListener('DOMContentLoaded', function () {
  loadRankings();
  startCountdown();
  initShop();
  initDailyReward();
});

// ─── Charger le classement depuis l'API ──────────────────────────────
function loadRankings() {
  // GET /api/rankings
  fetch(API_URL + '/rankings')
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success || !data.rankings || data.rankings.length === 0) return;

      // Top 3 → podium
      renderPodium(data.rankings.slice(0, 3));
      // Rang 4 et plus → tableau
      renderLeaderboard(data.rankings.slice(3), data.rankings);
      // Banner stats
      var total = document.getElementById('bannerTotal');
      if (total) total.textContent = data.rankings.length;
    })
    .catch(function (err) {
      console.error('[Classement] Erreur de chargement :', err);
    });
}

// ─── Mettre à jour le podium (1er, 2ème, 3ème) ───────────────────────
function renderPodium(top3) {
  var cards = document.querySelectorAll('.podium-card');
  // L'ordre HTML est : 2ème | 1er | 3ème (visuellement)
  var order = [top3[1] || null, top3[0] || null, top3[2] || null];

  order.forEach(function (player, i) {
    if (!player || !cards[i]) return;
    var av   = cards[i].querySelector('.podium-avatar');
    var name = cards[i].querySelector('.podium-name');
    var pts  = cards[i].querySelector('.podium-pts');
    if (av)   av.textContent   = player.avatar;
    if (name) name.textContent = player.username;
    if (pts)  pts.textContent  = player.points.toLocaleString('fr-FR') + ' pts';
  });
}

// ─── Remplir le tableau du classement (rang 4+) ──────────────────────
function renderLeaderboard(players, allRankings) {
  var lbRows = document.querySelector('.lb-rows');
  if (!lbRows) return;

  var currentUser = getUser(); // Défini dans auth.js

  lbRows.innerHTML = ''; // Vider les lignes statiques

  // Afficher les 3 premiers aussi dans le tableau (pour voir les 10 premiers)
  allRankings.forEach(function (player) {
    var isMe      = currentUser && player.username === currentUser.username;
    var rateClass = player.stats.successRate >= 70 ? 'good'
                  : player.stats.successRate >= 50 ? 'mid'
                  : 'low';

    var row = document.createElement('div');
    row.className = 'lb-row' + (isMe ? ' lb-row-me' : '');
    row.innerHTML =
      '<span class="lb-rank">' + player.rank + '</span>' +
      '<div class="lb-user">' +
        '<div class="lb-av' + (isMe ? ' av-me' : '') + '">' + player.avatar + '</div>' +
        '<span class="lb-pseudo">' + player.username + '</span>' +
        (isMe ? '<span class="vous-tag">Vous</span>' : '') +
      '</div>' +
      '<span class="lb-pts">' + player.points.toLocaleString('fr-FR') + ' pts</span>' +
      '<span class="lb-rate ' + rateClass + '">' + player.stats.successRate + '%</span>';

    lbRows.appendChild(row);
  });

  // Mettre à jour le header avec les vrais points de l'utilisateur connecté
  if (currentUser) {
    var me = allRankings.find(function (p) { return p.username === currentUser.username; });
    if (me) {
      var ptsBadge = document.querySelector('.points-badge span:last-child');
      if (ptsBadge) ptsBadge.textContent = me.points + ' pts';
      var avatarEl = document.querySelector('.avatar-circle');
      if (avatarEl) avatarEl.textContent = me.avatar;
    }
  }
}

// ─── Compte à rebours jusqu'à minuit (récompense quotidienne) ────────
function startCountdown() {
  function tick() {
    var el  = document.getElementById('countdown');
    if (!el) return;
    var now  = new Date();
    var end  = new Date();
    end.setHours(24, 0, 0, 0);
    var diff = end - now;
    var h    = String(Math.floor(diff / 3600000)).padStart(2, '0');
    var m    = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    var s    = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    el.textContent = h + ':' + m + ':' + s;
  }
  tick();
  setInterval(tick, 1000);
}

// ─── BOUTIQUE ─────────────────────────────────────────────────────────
function initShop() {
  var SHOP_ITEMS = [
    { name: 'Gants Pro',      cost: 500 },
    { name: 'Maillot Édition', cost: 800 },
    { name: 'Badge Légend',   cost: 350 },
    { name: 'Tenue VIP',      cost: 1200 }
  ];

  document.querySelectorAll('.shop-item').forEach(function (item, i) {
    var btn  = item.querySelector('.shop-btn');
    if (!btn || btn.classList.contains('locked')) return;

    var info = SHOP_ITEMS[i];
    if (!info) return;

    // Vérifier si déjà acheté
    var owned = JSON.parse(localStorage.getItem('bz_owned') || '[]');
    if (owned.includes(info.name)) {
      btn.textContent = '✓ Obtenu';
      btn.disabled = true;
      btn.style.background = '#2ec4b6';
      btn.style.color = '#fff';
      return;
    }

    btn.addEventListener('click', function () {
      var user = getUser();
      if (!user) { showToast('Connecte-toi pour acheter.', 'error'); return; }

      if ((user.points || 0) < info.cost) {
        showToast('Points insuffisants — il te faut ' + info.cost + ' pts.', 'error');
        return;
      }

      // Déduire les points localement
      user.points = (user.points || 0) - info.cost;
      localStorage.setItem('bz_user', JSON.stringify(user));

      // Marquer comme obtenu
      var owned = JSON.parse(localStorage.getItem('bz_owned') || '[]');
      owned.push(info.name);
      localStorage.setItem('bz_owned', JSON.stringify(owned));

      // Mettre à jour l'affichage
      btn.textContent = '✓ Obtenu';
      btn.disabled = true;
      btn.style.background = '#2ec4b6';
      btn.style.color = '#fff';

      // Rafraîchir le badge points dans le header
      var ptsBadge = document.querySelector('.points-badge span:last-child');
      if (ptsBadge) ptsBadge.textContent = user.points + ' pts';

      showToast(info.name + ' obtenu ! −' + info.cost + ' pts', 'success');
    });
  });
}

// ─── RÉCOMPENSE QUOTIDIENNE ───────────────────────────────────────────
function initDailyReward() {
  var btn = document.getElementById('claimBtn');
  if (!btn) return;

  var today     = new Date().toDateString();
  var lastClaim = localStorage.getItem('bz_daily_claim');

  if (lastClaim === today) {
    btn.innerHTML = '<img src="../images/icons/check-circle.svg" class="btn-icon" alt=""> Déjà récupéré aujourd\'hui';
    btn.disabled  = true;
    btn.style.background = '#aaa';
    return;
  }

  // Mettre à jour les points du jour affiché sur le dot "today"
  var todayDot = document.querySelector('.day-dot.today span');
  if (todayDot) todayDot.textContent = '+25';
}

function claimReward() {
  var btn = document.getElementById('claimBtn');
  if (!btn || btn.disabled) return;

  var user = getUser();
  if (!user) { showToast('Connecte-toi pour récupérer ta récompense.', 'error'); return; }

  var today = new Date().toDateString();
  localStorage.setItem('bz_daily_claim', today);

  user.points = (user.points || 0) + 25;
  localStorage.setItem('bz_user', JSON.stringify(user));

  btn.innerHTML = '<img src="../images/icons/check-circle.svg" class="btn-icon" alt=""> Points récupérés !';
  btn.disabled  = true;
  btn.style.background = '#2ec4b6';

  var ptsBadge = document.querySelector('.points-badge span:last-child');
  if (ptsBadge) ptsBadge.textContent = user.points + ' pts';

  showToast('+25 points récupérés !', 'success');
}

// ─── Toast notification ───────────────────────────────────────────────
function showToast(message, type) {
  var existing = document.querySelector('.bz-toast');
  if (existing) existing.remove();

  var toast = document.createElement('div');
  toast.className = 'bz-toast';
  toast.textContent = message;
  toast.style.cssText =
    'position:fixed;bottom:28px;right:28px;z-index:9999;' +
    'padding:14px 22px;border-radius:12px;font-weight:700;font-size:14px;' +
    'box-shadow:0 8px 24px rgba(0,0,0,0.15);transition:opacity 0.4s;' +
    (type === 'success'
      ? 'background:#2ec4b6;color:#fff;'
      : 'background:#e74c3c;color:#fff;');

  document.body.appendChild(toast);
  setTimeout(function () { toast.style.opacity = '0'; }, 2500);
  setTimeout(function () { toast.remove(); }, 3000);
}
