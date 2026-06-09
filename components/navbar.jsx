import { NavLink } from "react-router-dom";
import "./Navbar.css";

function Navbar() {
  return (
    <header className="navbar">

      <div className="logo">
        <span className="logo-icon">⚡</span>
        <span>BetZone</span>
      </div>

      <nav className="nav-links">

        <NavLink to="/">
          Home
        </NavLink>

        <NavLink to="/matches">
          Matchs
        </NavLink>

        <NavLink to="/leaderboard">
          Classement
        </NavLink>

        <NavLink to="/shop">
          Boutique
        </NavLink>

      </nav>

      <div className="auth-buttons">

        <NavLink
          to="/login"
          className="btn-login"
        >
          Connexion
        </NavLink>

        <NavLink
          to="/register"
          className="btn-register"
        >
          Inscription
        </NavLink>

      </div>

    </header>
  );
}

export default Navbar;