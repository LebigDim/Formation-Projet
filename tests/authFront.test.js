/**
 * @jest-environment jsdom
 *
 * Tests unitaires — auth.js (Front-end)
 * Couvre : localStorage, session, gardes de navigation
 * Commande : npx jest tests/authFront.test.js --verbose
 */

// ── Reproduction des fonctions auth.js dans l'environnement jsdom ──
const TOKEN_KEY = 'bz_token';
const USER_KEY  = 'bz_user';

function getToken()              { return localStorage.getItem(TOKEN_KEY); }
function getUser()               { var s = localStorage.getItem(USER_KEY); return s ? JSON.parse(s) : null; }
function isLoggedIn()            { return !!getToken(); }
function saveSession(token, user){ localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); }
function clearSession()          { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }

// Réinitialise le localStorage entre chaque test
beforeEach(() => localStorage.clear());


// ════════════════════════════════════════════════════════════════
//  Suite 1 — getToken / isLoggedIn
// ════════════════════════════════════════════════════════════════

// ┌──────────────────────────────────────────────────────────────┐
// │  📸 POWERPOINT — Slide : TESTS SESSION UTILISATEUR           │
// │  Screenshotter les suites 1 et 2 pour expliquer le           │
// │  fonctionnement du localStorage et de la session JWT.        │
// └──────────────────────────────────────────────────────────────┘

describe('getToken / isLoggedIn — lecture du localStorage', () => {

  it('✓ getToken() retourne null si aucun token stocké', () => {
    expect(getToken()).toBeNull();
  });

  it('✓ isLoggedIn() retourne false sans token', () => {
    expect(isLoggedIn()).toBe(false);
  });

  it('✓ isLoggedIn() retourne true quand bz_token est présent', () => {
    localStorage.setItem('bz_token', 'eyJ.fake.jwt');
    expect(isLoggedIn()).toBe(true);
  });

});


// ════════════════════════════════════════════════════════════════
//  Suite 2 — saveSession / clearSession
// ════════════════════════════════════════════════════════════════

describe('saveSession / clearSession — gestion de la session', () => {

  it('✓ saveSession stocke le token JWT dans bz_token', () => {
    saveSession('eyJ.mon.token', { username: 'Dim', points: 340 });

    expect(localStorage.getItem('bz_token')).toBe('eyJ.mon.token');
  });

  it('✓ saveSession stocke les données utilisateur dans bz_user', () => {
    saveSession('eyJ.mon.token', { username: 'Dim', points: 340, is_admin: false });

    const user = JSON.parse(localStorage.getItem('bz_user'));
    expect(user.username).toBe('Dim');
    expect(user.points).toBe(340);
  });

  it('✓ clearSession supprime le token et les données utilisateur', () => {
    saveSession('eyJ.mon.token', { username: 'Dim' });
    clearSession();

    expect(localStorage.getItem('bz_token')).toBeNull();
    expect(localStorage.getItem('bz_user')).toBeNull();
  });

  it('✓ isLoggedIn() retourne false après clearSession', () => {
    saveSession('eyJ.mon.token', { username: 'Dim' });
    clearSession();

    expect(isLoggedIn()).toBe(false);
  });

});


// ════════════════════════════════════════════════════════════════
//  Suite 3 — getUser
// ════════════════════════════════════════════════════════════════

describe('getUser — désérialisation des données', () => {

  it('✓ retourne null si bz_user est vide', () => {
    expect(getUser()).toBeNull();
  });

  it('✓ retourne l\'objet user correctement parsé', () => {
    localStorage.setItem('bz_user', JSON.stringify({
      username: 'Dim', points: 340, is_admin: false
    }));

    const user = getUser();
    expect(user.username).toBe('Dim');
    expect(user.points).toBe(340);
    expect(user.is_admin).toBe(false);
  });

  it('✓ détecte correctement un compte admin', () => {
    localStorage.setItem('bz_user', JSON.stringify({
      username: 'Admin', points: 0, is_admin: true
    }));

    expect(getUser().is_admin).toBe(true);
  });

});


// ════════════════════════════════════════════════════════════════
//  Suite 4 — Gardes de navigation (redirections)
// ════════════════════════════════════════════════════════════════

// ┌──────────────────────────────────────────────────────────────┐
// │  📸 POWERPOINT — Slide : PROTECTION DES ROUTES FRONT-END    │
// │  Screenshotter la suite 4 pour illustrer les redirections    │
// │  automatiques selon l'état de connexion et le rôle admin.   │
// └──────────────────────────────────────────────────────────────┘

describe('Gardes de navigation — protection des pages', () => {

  // Simule le guard : page protégée sans token → redirige
  function guardProtected(page) {
    var protectedPages = ['profil.html', 'pronostic.html'];
    if (protectedPages.includes(page) && !isLoggedIn()) {
      return 'login.html';
    }
    return null; // accès autorisé
  }

  // Simule le guard admin : admin.html sans is_admin → redirige
  function guardAdmin(page) {
    if (page !== 'admin.html') return null;
    var user = getUser();
    if (!isLoggedIn() || !user || !user.is_admin) {
      return 'Index.html';
    }
    return null;
  }

  it('✕ profil.html sans token → redirige vers login.html', () => {
    expect(guardProtected('profil.html')).toBe('login.html');
  });

  it('✓ profil.html avec token → accès autorisé', () => {
    saveSession('eyJ.token', { username: 'Dim', is_admin: false });
    expect(guardProtected('profil.html')).toBeNull();
  });

  it('✕ admin.html sans token → redirige vers Index.html', () => {
    expect(guardAdmin('admin.html')).toBe('Index.html');
  });

  it('✕ admin.html connecté mais pas admin → redirige vers Index.html', () => {
    saveSession('eyJ.token', { username: 'Dim', is_admin: false });
    expect(guardAdmin('admin.html')).toBe('Index.html');
  });

  it('✓ admin.html avec is_admin = true → accès autorisé', () => {
    saveSession('eyJ.token', { username: 'Admin', is_admin: true });
    expect(guardAdmin('admin.html')).toBeNull();
  });

});
