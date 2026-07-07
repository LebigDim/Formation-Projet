


document.addEventListener('DOMContentLoaded', function () {
  loadRankings();
  startCountdown();
  initShop();
  initDailyReward();
});

/*  classement API charge par GET */
function loadRankings() {

  fetch(API_URL + '/rankings')
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (!data.success || !data.rankings || data.rankings.length === 0) return;


      renderPodium(data.rankings.slice(0, 3));

      renderLeaderboard(data.rankings.slice(3), data.rankings);

      var total = document.getElementById('bannerTotal');
      if (total) total.textContent = data.rankings.length;
    })
    .catch(function (err) {
      console.error('[Classement] Erreur de chargement :', err);
    });
}

/*  podium  */
function renderPodium(top3) {
  var cards = document.querySelectorAll('.podium-card');

  var order = [top3[1] || null, top3[0] || null, top3[2] || null];

  order.forEach(function (player, i) {
    if (!player || !cards[i]) return;
    var av = cards[i].querySelector('.podium-avatar');
    var name = cards[i].querySelector('.podium-name');
    var pts = cards[i].querySelector('.podium-pts');
    if (av) av.textContent = player.avatar;
    if (name) name.textContent = player.username;
    if (pts) pts.textContent = player.points.toLocaleString('fr-FR') + ' pts';
  });
}

/*  tableau du classement */
function renderLeaderboard(players, allRankings) {
  var lbRows = document.querySelector('.lb-rows');
  if (!lbRows) return;

  var currentUser = getUser(); /* auth.js */

  lbRows.innerHTML = '';

  /* afficher les 3 */
  allRankings.forEach(function (player) {
    var isMe = currentUser && player.username === currentUser.username;

    var rateClass;
    if (player.stats.successRate >= 70) {
      rateClass = 'good';
    } else if (player.stats.successRate >= 50) {
      rateClass = 'mid';
    } else {
      rateClass = 'low';
    }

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

  /*  points user connecté */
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

/* ajoute un 0 devant les nombres < 10 (ex: 5 -> "05") */
function addZero(num) {
  if (num < 10) {
    return '0' + num;
  }
  return '' + num;
}

/* réc quoti comptes à rebours */
function startCountdown() {
  function tick() {
    var el = document.getElementById('countdown');
    if (!el) return;
    var now = new Date();
    var end = new Date();
    end.setHours(24, 0, 0, 0);
    var diff = end - now;
    var h = addZero(Math.floor(diff / 3600000));
    var m = addZero(Math.floor((diff % 3600000) / 60000));
    var s = addZero(Math.floor((diff % 60000) / 1000));
    el.textContent = h + ':' + m + ':' + s;
  }
  tick();
  setInterval(tick, 1000);
}

/*  boutique */
function initShop() {
  var SHOP_ITEMS = [
    { name: 'Gants Pro', cost: 500 },
    { name: 'Maillot Édition', cost: 800 },
    { name: 'Badge Légend', cost: 350 },
    { name: 'Tenue VIP', cost: 1200 }
  ];

  document.querySelectorAll('.shop-item').forEach(function (item, i) {
    var btn = item.querySelector('.shop-btn');
    if (!btn || btn.classList.contains('locked')) return;

    var info = SHOP_ITEMS[i];
    if (!info) return;

    /* vérif */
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

      /* enlever / obtenue / a jours */
      user.points = (user.points || 0) - info.cost;
      localStorage.setItem('bz_user', JSON.stringify(user));


      var owned = JSON.parse(localStorage.getItem('bz_owned') || '[]');
      owned.push(info.name);
      localStorage.setItem('bz_owned', JSON.stringify(owned));


      btn.textContent = '✓ Obtenu';
      btn.disabled = true;
      btn.style.background = '#2ec4b6';
      btn.style.color = '#fff';


      var ptsBadge = document.querySelector('.points-badge span:last-child');
      if (ptsBadge) ptsBadge.textContent = user.points + ' pts';

      showToast(info.name + ' obtenu ! −' + info.cost + ' pts', 'success');
    });
  });
}

/* réc quotidie*/
function initDailyReward() {
  var btn = document.getElementById('claimBtn');
  if (!btn) return;

  var today = new Date().toDateString();
  var lastClaim = localStorage.getItem('bz_daily_claim');

  if (lastClaim === today) {
    btn.textContent = 'Déjà récupéré aujourd\'hui';
    btn.disabled = true;
    btn.style.background = '#aaa';
    return;
  }

  /* pts a jour */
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

  btn.textContent = 'Points récupérés !';
  btn.disabled = true;
  btn.style.background = '#2ec4b6';

  var ptsBadge = document.querySelector('.points-badge span:last-child');
  if (ptsBadge) ptsBadge.textContent = user.points + ' pts';

  showToast('+25 points récupérés !', 'success');
}

/* toast notification */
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
