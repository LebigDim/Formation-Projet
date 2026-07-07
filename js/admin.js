
document.addEventListener('DOMContentLoaded', function () {

  /* vérif si user = admin */
  var user = getUser();
  if (!user || !user.is_admin) {
    window.location.href = 'index.html';
    return;
  }

  /* initiale */
  var avatar = document.getElementById('adminAvatar');
  if (avatar && user.username) {
    avatar.textContent = getInitials(user.username);
  }
});
