
var API_URL = 'http://localhost:3000/api';


var TOKEN_KEY = 'bz_token'; /* stocke le JWT reçu après connexion ou inscription */
var USER_KEY  = 'bz_user';  /* donné user (admin, pts etc) */


/* lit token depuis le locale */
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  var str = localStorage.getItem(USER_KEY);
  return str ? JSON.parse(str) : null;
  /* objet user convertit en json*/
}

/* si token = connecté */
function isLoggedIn() {
  return !!getToken();
}

/* token sauvegardé en locale, chaque page le renvoi pour valider */
function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

/* supprime token */
function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}


/* si pas connecté / pas admin = redirection
   backend jwt (401) protection */

var protectedPages = ['profil.html', 'pronostic.html'];
var adminPages     = ['admin.html'];
var authPages      = ['login.html', 'register.html'];

var currentPage = window.location.pathname.split('/').pop();

/* pas co = connection */
if (protectedPages.includes(currentPage) && !isLoggedIn()) {
  window.location.href = 'login.html';
}
/* pas admin = page acceuile*/
if (adminPages.includes(currentPage)) {
  var _adminUser = getUser();
  if (!isLoggedIn() || !_adminUser || !_adminUser.is_admin) {
    window.location.href = 'index.html';
  }
}
/* si co = profil*/
if (authPages.includes(currentPage) && isLoggedIn()) {
  window.location.href = 'profil.html';
}


/* mets le header et navbar a jours (pts initale etc) */
document.addEventListener('DOMContentLoaded', function () {
  adjustHeader();
  setupForm();
});

function adjustHeader() {
  var user     = getUser();
  var loggedIn = isLoggedIn();
  var header   = document.querySelector('header');
  if (!header) return;

  var authDiv     = header.querySelector('.auth');
  var authUserDiv = header.querySelector('.auth-user');

  if (loggedIn && user) {
    var avatar = getInitials(user.username);

    if (authDiv) {
      var newAuthUser = document.createElement('div');
      newAuthUser.className = 'auth-user';
      newAuthUser.innerHTML =
        '<div class="points-badge">' +
        '<img src="../images/icons/lightning.svg" class="icon-sm" alt="">' +
        '<span>' + (user.points !== undefined ? user.points : 0) + ' pts</span>' +
        '</div>' +
        '<div class="avatar-circle">' + avatar + '</div>';
      authDiv.parentNode.replaceChild(newAuthUser, authDiv);

    } else if (authUserDiv) {
      var ptsSpan = authUserDiv.querySelector('.points-badge span:last-child, .points-badge span');
      var av      = authUserDiv.querySelector('.avatar-circle');
      if (ptsSpan) ptsSpan.textContent = (user.points !== undefined ? user.points : 0) + ' pts';
      if (av)      av.textContent = avatar;
    }

    if (user.is_admin) {
      var nav = header.querySelector('nav');
      if (nav && !nav.querySelector('a[href="admin.html"]')) {
        var adminLink = document.createElement('a');
        adminLink.href = 'admin.html';
        adminLink.innerHTML = '⚙️ Admin';
        if (currentPage === 'admin.html') adminLink.classList.add('active');
        nav.appendChild(adminLink);
      }
    }

    setupAvatarDropdown();

  } else {
    if (authUserDiv) {
      var newAuth = document.createElement('div');
      newAuth.className = 'auth';
      newAuth.innerHTML =
        '<a href="login.html" class="btn dark">Connexion</a>' +
        '<a href="register.html" class="btn light">Inscription</a>';
      authUserDiv.parentNode.replaceChild(newAuth, authUserDiv);
    }
  }
}


/* burger profil / déco, déco supprime le jwt du localestorage */
function setupAvatarDropdown() {
  var avatarCircle = document.querySelector('.avatar-circle');
  var authUserDiv  = document.querySelector('.auth-user');

  if (!avatarCircle || !authUserDiv || authUserDiv.querySelector('.avatar-wrapper')) return;

  var wrapper = document.createElement('div');
  wrapper.className = 'avatar-wrapper';
  avatarCircle.parentNode.insertBefore(wrapper, avatarCircle);
  wrapper.appendChild(avatarCircle);

  var dropdown = document.createElement('div');
  dropdown.className = 'avatar-dropdown';
  dropdown.id = 'avatarDropdown';

  var profilLink = document.createElement('a');
  profilLink.href = 'profil.html';
  profilLink.textContent = '👤 Mon Profil';
  dropdown.appendChild(profilLink);

  var logoutLink = document.createElement('a');
  logoutLink.href = '#';
  logoutLink.textContent = '👋 Déconnexion';
  logoutLink.addEventListener('click', function (e) {
    e.preventDefault();
    clearSession(); /* supprime le token JWT et les données user du localStorage */
    window.location.href = 'login.html';
  });
  dropdown.appendChild(logoutLink);
  wrapper.appendChild(dropdown);

  avatarCircle.addEventListener('click', function (e) {
    e.stopPropagation();
    dropdown.classList.toggle('show');
  });
  window.addEventListener('click', function () {
    dropdown.classList.remove('show');
  });
}


/* gestion formulaires (login / inscription) via fetch,
   plutôt que le rechargement natif du formulaire, pour pouvoir
   afficher les erreurs et stocker le token sans recharger la page */
function setupForm() {
  var form = document.querySelector('.auth-card');
  if (!form) return;

  if (currentPage === 'login.html') {
    form.addEventListener('submit', handleLogin);
  } else if (currentPage === 'register.html') {
    form.addEventListener('submit', handleRegister);
  }
}


/* connexion : récupère identifiant + mot de passe, POST /api/auth/login,
   stocke le token renvoyé puis redirige vers profil.html */
function handleLogin(e) {
  e.preventDefault(); /* empêche le rechargement natif de la page */
  var form     = e.target;
  var inputs   = form.querySelectorAll('input[type="text"], input[type="email"], input[type="password"]');
  var loginId  = inputs[0] ? inputs[0].value.trim() : '';
  var password = inputs[1] ? inputs[1].value : '';
  var submitBtn = form.querySelector('.submit-btn');

  if (!loginId || !password) {
    showFormError(form, 'Veuillez remplir tous les champs.');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Connexion en cours...';

  fetch(API_URL + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginIdentifier: loginId, password: password })
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.success) {
        saveSession(data.token, data.user);
        window.location.href = 'profil.html';
      } else {
        showFormError(form, data.message || 'Identifiants incorrects.');
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> Se connecter';
      }
    })
    .catch(function () {
      showFormError(form, 'Impossible de contacter le serveur. Vérifiez que le back-end est démarré sur http://localhost:3000');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> Se connecter';
    });
}


/* inscription : valide les champs POST /api/auth/register,
  Back renvoi un jwt valide donc pas besoin de se reco */
function handleRegister(e) {
  e.preventDefault();
  var form            = e.target;
  var inputs          = form.querySelectorAll('input');
  var username        = inputs[0] ? inputs[0].value.trim() : '';
  var email           = inputs[1] ? inputs[1].value.trim() : '';
  var password        = inputs[2] ? inputs[2].value : '';
  var confirmPassword = inputs[3] ? inputs[3].value : '';
  var termsChecked    = inputs[4] ? inputs[4].checked : false;
  var submitBtn       = form.querySelector('.submit-btn');

  if (!username || !email || !password || !confirmPassword) {
    showFormError(form, 'Veuillez remplir tous les champs.');
    return;
  }
  if (password !== confirmPassword) {
    showFormError(form, 'Les mots de passe ne correspondent pas.');
    return;
  }
  if (!termsChecked) {
    showFormError(form, "Veuillez accepter les conditions d'utilisation.");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Inscription en cours...';

  fetch(API_URL + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: username, email: email, password: password })
  })
    .then(function (res) { return res.json(); })
    .then(function (data) {
      if (data.success) {
        saveSession(data.token, data.user);
        window.location.href = 'profil.html';
      } else {
        showFormError(form, data.message || "Erreur lors de l'inscription.");
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> S\'inscrire';
      }
    })
    .catch(function () {
      showFormError(form, 'Impossible de contacter le serveur. Vérifiez que le back-end est démarré sur http://localhost:3000');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<img src="../images/icons/lightning.svg" class="btn-icon" alt=""> S\'inscrire';
    });
}


/* erreur formulaire */
function showFormError(form, message) {
  var errorEl = form.querySelector('.form-error');
  if (!errorEl) {
    errorEl = document.createElement('p');
    errorEl.className = 'form-error';
    errorEl.style.cssText = 'color:#e74c3c;text-align:center;margin:8px 0 0;font-size:0.9rem;font-weight:500;';
    var submitBtn = form.querySelector('.submit-btn');
    form.insertBefore(errorEl, submitBtn);
  }
  errorEl.textContent = message;
}
