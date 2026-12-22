// quick lil note: this web page owns one main screen, so most user actions start around here.
// Learner signup page; collects profile, language, CEFR, and consent data for account creation.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [preferredInterfaceLanguage, setPreferredInterfaceLanguage] =
    useState(1);
  const [targetLearningLanguage, setTargetLearningLanguage] = useState(2);
  const [cefrSelfAssessment, setCefrSelfAssessment] = useState(1);
  const [analyticsConsent, setAnalyticsConsent] = useState(true);
  const [audioRetentionConsent, setAudioRetentionConsent] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post("/auth/signup", {
        fullName,
        username,
        email,
        password,
        passwordConfirmation: confirmPassword,
        preferredInterfaceLanguage,
        targetLearningLanguage,
        cefrSelfAssessment,
        analyticsConsent,
        audioRetentionConsent,
      });

      login({
        token: response.data.sessionToken,
        role: "learner",
        userId: response.data.userId,
      });

      navigate("/home");
    } catch (err) {
      setError(
        err.response?.data || "Signup failed. Please check your information."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      headerTitle="Create Account"
      headerSubtitle="Set up your LinguaCoach learner profile."
    >
      <h2 className="auth-form-title">Start learning</h2>
      <p className="auth-form-subtitle">
        Create your account and choose the language settings for your practice
        path.
      </p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="full-name">Full Name</label>
            <input
              id="full-name"
              className="input"
              placeholder="John Doe"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              className="input"
              placeholder="johndoe"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            className="input"
            placeholder="john@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirm-password">Confirm Password</label>
            <input
              id="confirm-password"
              type="password"
              className="input"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="interface-language">
              Preferred Interface Language
            </label>
            <select
              id="interface-language"
              className="input"
              value={preferredInterfaceLanguage}
              onChange={(e) =>
                setPreferredInterfaceLanguage(Number(e.target.value))
              }
            >
              <option value={1}>English</option>
              <option value={2}>French</option>
              <option value={3}>Arabic</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="target-language">Target Learning Language</label>
            <select
              id="target-language"
              className="input"
              value={targetLearningLanguage}
              onChange={(e) =>
                setTargetLearningLanguage(Number(e.target.value))
              }
            >
              <option value={1}>English</option>
              <option value={2}>French</option>
              <option value={3}>Arabic</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="cefr">CEFR Self-Assessment</label>
          <select
            id="cefr"
            className="input"
            value={cefrSelfAssessment}
            onChange={(e) => setCefrSelfAssessment(Number(e.target.value))}
          >
            <option value={1}>A1</option>
            <option value={2}>A2</option>
            <option value={3}>B1</option>
            <option value={4}>B2</option>
            <option value={5}>C1</option>
            <option value={6}>C2</option>
          </select>
        </div>

        <label className="checkbox-card">
          <input
            type="checkbox"
            checked={analyticsConsent}
            onChange={(e) => setAnalyticsConsent(e.target.checked)}
          />
          <span>Analytics Consent</span>
        </label>

        <label className="checkbox-card">
          <input
            type="checkbox"
            checked={audioRetentionConsent}
            onChange={(e) => setAudioRetentionConsent(e.target.checked)}
          />
          <span>Audio Retention Consent</span>
        </label>

        {error && <p className="form-error" role="alert">{typeof error === "string" ? error : error?.detail || error?.title || error?.message || "The request failed. Please try again."}</p>}

        <button className="btn-primary" type="submit" disabled={isLoading}>
          {isLoading ? "Creating..." : "Create Account"}
        </button>
      </form>

      <div className="auth-link-row">
        <Link to="/" className="auth-link">
          Already have an account? Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}

export default SignupPage;
