// quick lil note: this web page owns one main screen, so most user actions start around here.
// Learner login page; sends credentials to the backend and saves the returned session.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!identifier.trim()) {
      setError("Please enter your email or username.");
      return;
    }

    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post("/auth/login", {
        identifier: identifier.trim(),
        password: password,
      });

      login({
        token: response.data.sessionToken,
        role: "learner",
        userId: response.data.userId,
      });

      navigate("/home");
    } catch (err) {
      setError(
        err.response?.data || "Login failed. Please check your credentials."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      headerTitle="LinguaCoach"
      headerSubtitle="Practice languages naturally with guided scenarios and smart review."
    >
      <h2 className="auth-form-title">Welcome back</h2>
      <p className="auth-form-subtitle">
        Sign in to continue your learning path.
      </p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="identifier">Email or Username</label>
          <input
            id="identifier"
            className="input"
            placeholder="Enter your email or username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <div className="forgot-password-row">
          <Link to="/forgot-password" className="auth-link">
            Forgot password?
          </Link>
        </div>

        {error && <p className="form-error" role="alert">{typeof error === "string" ? error : error?.detail || error?.title || error?.message || "The request failed. Please try again."}</p>}

        <button className="btn-primary" type="submit" disabled={isLoading}>
          {isLoading ? "Signing In..." : "Sign In"}
        </button>
      </form>

      <div className="auth-divider">or</div>

      <Link to="/signup">
        <button className="btn-secondary">Create Account</button>
      </Link>

      <div className="auth-link-row">
        <Link to="/operator-login" className="auth-link">
          Are you a coach? Login here
        </Link>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
