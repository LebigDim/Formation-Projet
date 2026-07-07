
/* flm de repeter 3 fois la même fonction = 3 lettre par équipe pour plusieurs page */

function makeAbbr(name) {
  if (!name) return '???';
  var words = name.split(' ');
  if (words.length === 1) return name.substring(0, 3).toUpperCase();
  return words.filter(function (w) { return w.length > 1; })
    .map(function (w) { return w[0]; })
    .join('').substring(0, 3).toUpperCase();
}

/* 2 premieres lettres d'un pseudo en majuscule, pour l'avatar (ex: "JulienD" -> "JU") */
function getInitials(username) {
  var name = username || 'JO';
  return (name[0] + (name[1] || '')).toUpperCase();
}

/* date complete en francais (ex: "lundi 3 juin 2026") */
function formatLongDate(date) {
  return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/* heure au format HH:MM */
function formatTime(date) {
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}
