// quick lil note: this web page owns one main screen, so most user actions start around here.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function OperatorLoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await api.post("/auth/login", {
        identifier,
        password,
      });

      // Save operator session.
      login({
        token: response.data.sessionToken,
        role: "operator",
        userId: response.data.userId,
      });

      navigate("/operator/dashboard");
    } catch (err) {
      setError(
        err.response?.data || "Operator login failed. Please check your credentials."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="operator-login-layout" style={{ display: "flex", minHeight: "100vh" }}>
      <div
        style={{
          flex: 1,
          background: "var(--gradient-primary)",
          color: "white",
          padding: "60px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>LinguaCoach</h1>
          <p style={{ marginTop: "18px", fontSize: "1.2rem" }}>Operator Portal</p>
        </div>

        <div style={{ fontSize: "1.2rem", lineHeight: 1.8, opacity: 0.9 }}>
          <p>Manage learners, review sessions, and track progress.</p>
          <p>Empowering language learning through AI-powered coaching.</p>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px",
        }}
      >
        <div style={{ width: "100%", maxWidth: "560px" }}>
          <h2 style={{ fontSize: "2rem", marginBottom: "10px" }}>Operator Login</h2>
          <p style={{ color: "var(--color-text-soft)", marginBottom: "30px" }}>
            Sign in to access the operator portal
          </p>

          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: "18px" }}>
              <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                Email or Username
              </label>
              <input
                className="input"
                placeholder="Enter your email or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: "24px" }}>
              <label style={{ display: "block", marginBottom: "8px", fontWeight: "600" }}>
                Password
              </label>
              <input
                type="password"
                className="input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && (
              <p style={{ color: "var(--color-danger)", marginBottom: "18px" }}>
                {error}
              </p>
            )}

            <button className="btn-primary" type="submit" disabled={isLoading}>
              {isLoading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <div style={{ textAlign: "center", marginTop: "28px" }}>
            <Link to="/" style={{ color: "var(--color-primary)" }}>
              ← Back to Learner App
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default OperatorLoginPage;