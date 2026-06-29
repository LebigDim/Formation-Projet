
// ============================================================
//  auth.js — Gestion de l'authentification côté FRONT-END
// ============================================================
//
//  Ce fichier est chargé sur TOUTES les pages du site (via <script src="../js/auth.js">).
//  Son rôle : gérer la session utilisateur sans rechargement de page,
//  en s'appuyant sur le localStorage du navigateur et les tokens JWT.
//
//  POURQUOI CE FICHIER EST CHARGÉ SUR TOUTES LES PAGES ?
//  → Il s'exécute dès le chargement et met à jour le header automatiquement
//    (avatar, points, boutons connexion/inscription) selon si l'utilisateur est connecté ou non.
// ============================================================


// ============================================================
//  1. URL DE BASE DE L'API BACK-END
// ============================================================
//
//  Toutes les requêtes HTTP (fetch) partent vers cette adresse.
//  Le front-end (fichiers HTML) et le back-end (Node.js/Express) tournent
//  sur des ports différents : le front ouvre les .html directement dans
//  le navigateur, le back écoute sur le port 3000.
//  CORS est activé côté serveur pour autoriser ces requêtes cross-origin.
// ============================================================
var API_URL = 'http://localhost:3000/api';


// ============================================================
//  2. CLÉS DE STOCKAGE DANS LE localStorage
// ============================================================
//
//  POURQUOI LE localStorage ET PAS LES COOKIES ?
//  → Le localStorage est plus simple à utiliser en JavaScript pur
//    (pas besoin de parser des chaînes de cookies).
//  → Il persiste après fermeture de l'onglet, ce qui permet de rester
//    connecté d'une visite à l'autre (comme sur la plupart des sites).
//  → Pas d'envoi automatique avec chaque requête HTTP (contrairement aux cookies),
//    donc on contrôle précisément quand on envoie le token.
//
//  POURQUOI DES NOMS PRÉFIXÉS "bz_" ?
//  → Pour éviter les conflits si d'autres scripts ou bibliothèques
//    utilisent aussi des clés "token" ou "user" dans le localStorage.
// ============================================================
var TOKEN_KEY = 'bz_token'; // Stocke le JWT reçu après connexion ou inscription
var USER_KEY  = 'bz_user';  // Stocke les données utilisateur (pseudo, points, is_admin...)


// ============================================================
//  3. FONCTIONS UTILITAIRES DE SESSION
// ============================================================

// Lit le token JWT depuis le localStorage
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

// Lit et désérialise les données utilisateur depuis le localStorage
function getUser() {
  var str = localStorage.getItem(USER_KEY);
  return str ? JSON.parse(str) : null;
  // JSON.parse : le localStorage ne stocke que des chaînes de caractères,
  // donc l'objet utilisateur a été converti en JSON lors de la sauvegarde.
}

// Vérifie si un token est présent → l'utilisateur est considéré connecté
function isLoggedIn() {
  return !!getToken();
  // !! convertit la valeur en booléen :
  //   null → false  (pas de token = pas connecté)
  //   "eyJ..." → true (token présent = connecté)
  // Note : on ne vérifie pas ici si le token est encore valide (non expiré).
  // La validation côté serveur se fait automatiquement à chaque appel API.
}

// ============================================================
//  saveSession — appelée après connexion ou inscription réussie
//
//  POURQUOI STOCKER LE TOKEN JWT DANS LE localStorage ?
//  → Le back-end ne garde PAS de session en mémoire (il est "stateless").
//    Il ne sait pas qui est connecté entre deux requêtes.
//    Le token JWT est la preuve d'identité que le front-end doit renvoyer
//    à chaque requête pour prouver "je suis bien l'utilisateur X".
//
//  COMMENT ÇA FONCTIONNE ?
//    1. L'utilisateur se connecte → le back-end génère un JWT signé et le renvoie.
//    2. On le sauvegarde ici dans le localStorage.
//    3. À chaque requête protégée (paris, profil, admin...), on l'envoie
//       dans le header HTTP : Authorization: Bearer <token>
//    4. Le back-end vérifie la signature du token, et si elle est valide,
//       il sait qui fait la requête sans consulter la base de données.
// ============================================================
function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  // JSON.stringify : convertit l'objet JS en chaîne pour le localStorage
}

// Supprime le token et les données utilisateur → déconnexion
function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  // Après cette suppression, isLoggedIn() retournera false
  // et toutes les pages protégées redirigeront vers login.html
}


// ============================================================
//  4. PROTECTION DES PAGES (GARDE DE NAVIGATION)
// ============================================================
//
//  POURQUOI FAIRE ÇA CÔTÉ FRONT-END ?
//  → Pour une meilleure UX : redirection immédiate sans attendre une réponse serveur.
//  → La vraie sécurité est assurée côté back-end : même si quelqu'un
//    contournait cette redirection, toute requête API sans token valide
//    serait rejetée avec une erreur 401 (Unauthorized).
//
//  Pages protégées : nécessitent d'être connecté pour y accéder
//  Pages auth      : accessibles uniquement si NON connecté
// ============================================================
var protectedPages = ['profil.html', 'pronostic.html'];
var adminPages     = ['admin.html'];
var authPages      = ['login.html', 'register.html'];

var currentPage = window.location.pathname.split('/').pop();

// protéction si pas connecté = login 
if (protectedPages.includes(currentPage) && !isLoggedIn()) {
  window.location.href = 'login.html';
}
// protéction si pas admin = page index
if (adminPages.includes(currentPage)) {
  var _adminUser = getUser();
  if (!isLoggedIn() || !_adminUser || !_adminUser.is_admin) {
    window.location.href = 'Index.html';
  }
}
// Si l'utilisateur est déjà connecté et essaie d'accéder à login/register → profil
if (authPages.includes(currentPage) && isLoggedIn()) {
  window.location.href = 'profil.html';
}


// ============================================================
//  5. MISE À JOUR DU HEADER AU CHARGEMENT DE LA PAGE
// ============================================================
//
//  Dès que le DOM est prêt, on met à jour le header dynamiquement :
//  → Connecté  : affiche l'avatar avec les initiales + les points
//  → Déconnecté: affiche les boutons "Connexion" et "Inscription"
//
//  POURQUOI EN JAVASCRIPT PLUTÔT QU'EN HTML STATIQUE ?
//  → Le header est identique sur toutes les pages, mais son contenu
//    change selon l'état de connexion. On évite ainsi de dupliquer
//    deux versions du header dans chaque fichier HTML.
// ============================================================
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
    var name   = user.username || 'JO';
    var avatar = (name[0] + (name[1] || '')).toUpperCase();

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


// ============================================================
//  6. MENU DÉROULANT SUR L'AVATAR (Profil + Déconnexion)
// ============================================================
//
//  Un clic sur l'avatar affiche un petit menu avec :
//  → "Mon Profil" → redirige vers profil.html
//  → "Déconnexion" → appelle clearSession() puis redirige vers login.html
//
//  La déconnexion côté front-end consiste simplement à supprimer le token
//  du localStorage. Le back-end n'a rien à faire car il est stateless :
//  sans token valide envoyé, les requêtes sont automatiquement rejetées.
// ============================================================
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
    clearSession(); // Supprime le token JWT et les données user du localStorage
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


// ============================================================
//  7. GESTION DES FORMULAIRES (Login / Inscription)
// ============================================================
//
//  Les formulaires envoient les données au back-end via fetch() (requête HTTP).
//  On n'utilise PAS le comportement natif du formulaire (rechargement de page)
//  car on veut :
//    → Afficher les erreurs sans rechargement
//    → Récupérer le token JWT de la réponse et le stocker
//    → Rediriger vers profil.html après succès
// ============================================================
function setupForm() {
  var form = document.querySelector('.auth-card');
  if (!form) return;

  if (currentPage === 'login.html') {
    form.addEventListener('submit', handleLogin);
  } else if (currentPage === 'register.html') {
    form.addEventListener('submit', handleRegister);
  }
}


// ============================================================
//  handleLogin — Connexion de l'utilisateur
// ============================================================
//
//  Flux complet :
//    1. Récupère email/pseudo + mot de passe du formulaire
//    2. Envoie une requête POST /api/auth/login au back-end
//    3. Le back-end vérifie le mot de passe (bcrypt) et retourne un JWT
//    4. On sauvegarde le token dans le localStorage via saveSession()
//    5. Redirection vers profil.html
//
//  En cas d'échec : affichage du message d'erreur dans le formulaire
// ============================================================
function handleLogin(e) {
  e.preventDefault(); // Empêche le rechargement natif de la page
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
        // ── CONNEXION RÉUSSIE ──────────────────────────────────────
        // Le back-end renvoie : { success: true, token: "eyJ...", user: {...} }
        // On stocke le token JWT et les données dans le localStorage
        // → Toutes les prochaines requêtes incluront ce token dans le header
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


// ============================================================
//  handleRegister — Inscription d'un nouvel utilisateur
// ============================================================
//
//  Flux complet :
//    1. Valide les champs (correspondance des mots de passe, CGU...)
//    2. Envoie une requête POST /api/auth/register
//    3. Le back-end hache le mot de passe (bcrypt), crée le compte en BDD,
//       et retourne immédiatement un JWT pour connexion automatique
//    4. On stocke la session → l'utilisateur est connecté dès l'inscription
// ============================================================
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
        // ── INSCRIPTION RÉUSSIE ────────────────────────────────────
        // Le back-end crée le compte et renvoie directement un JWT
        // → L'utilisateur est connecté automatiquement sans avoir à se reconnecter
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


// ============================================================
//  showFormError — Affiche un message d'erreur dans le formulaire
// ============================================================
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
