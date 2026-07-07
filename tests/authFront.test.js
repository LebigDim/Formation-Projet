


/* Commande : npx jest tests/authFront.test.js --verbose */


const TOKEN_KEY = 'bz_token';
const USER_KEY  = 'bz_user';

function getToken()              { return localStorage.getItem(TOKEN_KEY); }
function getUser()               { var s = localStorage.getItem(USER_KEY); return s ? JSON.parse(s) : null; }
function isLoggedIn()            { return !!getToken(); }
function saveSession(token, user){ localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); }
function clearSession()          { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); }

/* reùet a 0 le local storage */
beforeEach(() => localStorage.clear());

/*locale storage avec Jwt */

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



/*  saveSession / clearSession */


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


/* test get User */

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

