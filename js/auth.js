// =====================================================================
// BETZONE — auth.js
// Gère l'authentification, la protection des pages et le header.
// Ce fichier est chargé sur TOUTES les pages (via <script src="../js/auth.js">)
// =====================================================================

// URL de base du serveur back-end (Express)
var API_URL = 'http://localhost:3000/api';

// ─── Clés utilisées dans localStorage ────────────────────────────────
var TOKEN_KEY = 'bz_token'; // Le JWT reçu après connexion
var USER_KEY  = 'bz_user';  // Les données utilisateur (pseudo, points, etc.)

// ─── Fonctions utilitaires (accessibles dans les autres scripts JS) ──

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  var str = localStorage.getItem(USER_KEY);
  return str ? JSON.parse(str) : null;
}

function isLoggedIn() {
  return !!getToken(); // Retourne true si un token JWT est stocké
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// ─── Protection des pages ─────────────────────────────────────────────
// Ces pages nécessitent d'être connecté pour y accéder
var protectedPages = ['profil.html', 'pronostic.html'];
// Ces pages redirigent vers le profil si l'utilisateur est déjà connecté
var authPages      = ['login.html', 'register.html'];

var currentPage = window.location.pathname.split('/').pop();

// Rediriger vers login si page protégée et pas connecté
if (protectedPages.includes(currentPage) && !isLoggedIn()) {
  window.location.href = 'login.html';
}
// Rediriger vers le profil si déjà connecté et sur une page d'auth
if (authPages.includes(currentPage) && isLoggedIn()) {
  window.location.href = 'profil.html';
}

// ─── Initialisation au chargement du DOM ─────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  adjustHeader(); // Adapter le header (connecté vs déconnecté)
  setupForm();    // Brancher les formulaires login/register sur l'API
});

// ─── Adapter le header selon l'état de connexion ─────────────────────
function adjustHeader() {
  var user     = getUser();
  var loggedIn = isLoggedIn();
  var header   = document.querySelector('header');
  if (!header) return;

  var authDiv     = header.querySelector('.auth');
  var authUserDiv = header.querySelector('.auth-user');

  if (loggedIn && user) {
    // Calculer l'avatar (2 premières lettres du pseudo en majuscule)
    var name   = user.username || 'JO';
    var avatar = (name[0] + (name[1] || '')).toUpperCase();

    if (authDiv) {
      // Remplacer le bloc connexion/inscription par le bloc utilisateur connecté
      var newAuthUser = document.createElement('div');
      newAuthUser.className = 'auth-user';
      newAuthUser.innerHTML =
        '<div class="points-badge">' +
          '<img src="../images/icons/lightning.svg" class="icon-sm" alt="">' +
          '<span>' + (user.points !== undefined ? user.points : 340) + ' pts</span>' +
        '</div>' +
        '<div class="avatar-circle">' + avatar + '</div>';
      authDiv.parentNode.replaceChild(newAuthUser, authDiv);
    } else if (authUserDiv) {
      // Mettre à jour les valeurs existantes avec les données réelles
      var ptsSpan = authUserDiv.querySelector('.points-badge span:last-child, .points-badge span');
      var av      = authUserDiv.querySelector('.avatar-circle');
      if (ptsSpan) ptsSpan.textContent = (user.points !== undefined ? user.points : 340) + ' pts';
      if (av) av.textContent = avatar;
    }
    setupAvatarDropdown();
  } else {
    // Remplacer le bloc utilisateur par les boutons connexion/inscription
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

// ─── Menu déroulant sur l'avatar (Profil + Déconnexion) ──────────────
function setupAvatarDropdown() {
  var avatarCircle = document.querySelector('.avatar-circle');
  var authUserDiv  = document.querySelector('.auth-user');

  // Éviter de créer le dropdown en double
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
    clearSession();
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

// ─── Brancher les formulaires login / register sur l'API ─────────────
function setupForm() {
  var form = document.querySelector('.auth-card');
  if (!form) return;

  if (currentPage === 'login.html') {
    form.addEventListener('submit', handleLogin);
  } else if (currentPage === 'register.html') {
    form.addEventListener('submit', handleRegister);
  }
}

// ─── CONNEXION ────────────────────────────────────────────────────────
function handleLogin(e) {
  e.preventDefault();
  var form      = e.target;
  var inputs    = form.querySelectorAll('input[type="text"], input[type="email"], input[type="password"]');
  var loginId   = inputs[0] ? inputs[0].value.trim() : '';
  var password  = inputs[1] ? inputs[1].value : '';
  var submitBtn = form.querySelector('.submit-btn');

  if (!loginId || !password) {
    showFormError(form, 'Veuillez remplir tous les champs.');
    return;
  }

  submitBtn.disabled    = true;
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

// ─── INSCRIPTION ──────────────────────────────────────────────────────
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

  submitBtn.disabled    = true;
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

// ─── Afficher un message d'erreur dans le formulaire ─────────────────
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
