// BetZone Authentication and Redirection Management

// List of pages that require the user to be logged in
const protectedPages = ["profil.html", "pronostic.html"];
const currentPage = window.location.pathname.split("/").pop();

// 1. Initial redirect check (runs immediately to prevent flash of content)
const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";
if (protectedPages.includes(currentPage) && !isLoggedIn) {
  window.location.href = "login.html";
}

// 2. Redirect logged-in users away from auth pages
const authPages = ["login.html", "register.html"];
if (authPages.includes(currentPage) && isLoggedIn) {
  window.location.href = "profil.html";
}

document.addEventListener("DOMContentLoaded", () => {
  // 3. Handle Login & Registration form submissions (simulation)
  const authForm = document.querySelector(".auth-card");
  if (authForm) {
    authForm.addEventListener("submit", (e) => {
      e.preventDefault();
      localStorage.setItem("isLoggedIn", "true");
      window.location.href = "profil.html";
    });
  }

  // 4. Dynamically adjust header based on connection state
  adjustHeader();
});

function adjustHeader() {
  const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";
  const header = document.querySelector("header");
  if (!header) return;

  const authDiv = header.querySelector(".auth");
  const authUserDiv = header.querySelector(".auth-user");

  if (isLoggedIn) {
    // If logged in, ensure we display the .auth-user block
    if (authDiv) {
      // Replace .auth with .auth-user
      const newAuthUser = document.createElement("div");
      newAuthUser.className = "auth-user";
      newAuthUser.innerHTML = `
        <div class="points-badge">
          <span>⚡</span>
          <span>340 pts</span>
        </div>
        <div class="avatar-circle">DV</div>
      `;
      authDiv.parentNode.replaceChild(newAuthUser, authDiv);
    }
    // Set up dropdown on the active avatar-circle (whether it was static or dynamic)
    setupAvatarDropdown();
  } else {
    // If logged out, ensure we display the .auth block (Connexion / Inscription)
    if (authUserDiv) {
      // Replace .auth-user with .auth
      const newAuth = document.createElement("div");
      newAuth.className = "auth";
      newAuth.innerHTML = `
        <a href="login.html" class="btn dark">Connexion</a>
        <a href="register.html" class="btn light">Inscription</a>
      `;
      authUserDiv.parentNode.replaceChild(newAuth, authUserDiv);
    }
  }
}

function setupAvatarDropdown() {
  const avatarCircle = document.querySelector(".avatar-circle");
  const authUserDiv = document.querySelector(".auth-user");

  // Prevent duplicate setup
  if (avatarCircle && authUserDiv && !authUserDiv.querySelector(".avatar-wrapper")) {
    // Create wrapper for dropdown positioning
    const wrapper = document.createElement("div");
    wrapper.className = "avatar-wrapper";
    
    // Insert wrapper before avatarCircle, then move avatarCircle inside it
    avatarCircle.parentNode.insertBefore(wrapper, avatarCircle);
    wrapper.appendChild(avatarCircle);
    
    // Create dropdown menu element
    const dropdown = document.createElement("div");
    dropdown.className = "avatar-dropdown";
    dropdown.id = "avatarDropdown";
    
    // Create Logout Link
    const logoutLink = document.createElement("a");
    logoutLink.href = "#";
    logoutLink.innerHTML = "👋 Déconnexion";
    logoutLink.addEventListener("click", (e) => {
      e.preventDefault();
      localStorage.removeItem("isLoggedIn");
      window.location.href = "login.html";
    });
    
    dropdown.appendChild(logoutLink);
    wrapper.appendChild(dropdown);
    
    // Toggle dropdown visibility on click
    avatarCircle.addEventListener("click", (e) => {
      e.stopPropagation();
      dropdown.classList.toggle("show");
    });
    
    // Close dropdown if clicked outside
    window.addEventListener("click", () => {
      dropdown.classList.remove("show");
    });
  }
}
