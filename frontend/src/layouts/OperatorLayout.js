// quick lil note: layout wrapper for web pages, basically the shell around the screen.
// Shared layout wrapper for operator/admin pages, including operator navigation and headings.
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function OperatorLayout({ children, pageTitle, pageSubtitle }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const isActive = (path) => location.pathname === path;

  const handleLogout = () => {
    logout();
    navigate("/operator-login");
  };

  return (
    <div className="operator-layout">
      <aside className="operator-sidebar">
        <div style={{ marginBottom: "36px" }}>
          <h2
            style={{
              margin: 0,
              color: "var(--color-primary)",
              fontSize: "2rem",
              fontWeight: "700",
            }}
          >
            LinguaCoach
          </h2>
          <p style={{ color: "var(--color-text-soft)", marginTop: "10px" }}>
            Operator Portal
          </p>
        </div>

        <nav style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <Link
            to="/operator/dashboard"
            className={`operator-nav-link ${
              isActive("/operator/dashboard") ? "active" : ""
            }`}
          >
            Dashboard
          </Link>

          <Link
            to="/operator/learners"
            className={`operator-nav-link ${
              isActive("/operator/learners") ? "active" : ""
            }`}
          >
            Learners
          </Link>

          <Link
            to="/operator/sessions"
            className={`operator-nav-link ${
              isActive("/operator/sessions") ? "active" : ""
            }`}
          >
            Sessions
          </Link>

          <Link
            to="/operator/scenarios"
            className={`operator-nav-link ${
              isActive("/operator/scenarios") ? "active" : ""
            }`}
          >
            Scenarios
          </Link>

          <Link
            to="/operator/analytics"
            className={`operator-nav-link ${
              isActive("/operator/analytics") ? "active" : ""
            }`}
          >
            Analytics
          </Link>
        </nav>

        <div style={{ marginTop: "auto", paddingTop: "40px" }}>
          <p style={{ margin: 0, color: "var(--color-text-soft)" }}>Logged in as</p>
<p style={{ marginTop: "8px", fontWeight: "700" }}>
  Operator Session
</p>
          <button
            onClick={handleLogout}
            style={{
              marginTop: "20px",
              border: "none",
              background: "transparent",
              color: "var(--color-danger)",
              fontWeight: "700",
              cursor: "pointer",
              padding: 0,
            }}
          >
            Logout
          </button>
        </div>
      </aside>

      <main className="operator-content">
        <div style={{ marginBottom: "32px" }}>
          <h1 className="page-title">{pageTitle}</h1>
          {pageSubtitle && <p className="page-subtitle">{pageSubtitle}</p>}
        </div>

        {children}
      </main>
    </div>
  );
}

export default OperatorLayout;