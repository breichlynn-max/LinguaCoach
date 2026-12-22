// quick lil note: this web page owns one main screen, so most user actions start around here.
// Forgot-password page; requests a reset token/link from the backend.
import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import api from "../../services/api";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [demoResetToken, setDemoResetToken] = useState("");

  const resetPasswordUrl = `/reset-password?email=${encodeURIComponent(
    email.trim()
  )}${demoResetToken ? `&token=${encodeURIComponent(demoResetToken)}` : ""}`;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setDemoResetToken("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post("/auth/forgot-password", {
        email: email.trim(),
      });

      const demoToken = response.data?.resetTokenForDemo || "";
      const emailSent = response.data?.emailSent;
      const demoEmailError = response.data?.emailErrorForDemo || "";

      setDemoResetToken(emailSent === true ? "" : demoToken);
      if (demoEmailError) {
        console.warn("LinguaCoach password reset email delivery note:", demoEmailError);
      }
    } catch (err) {
      const backendError = err.response?.data?.message || err.response?.data;

      setError(
        typeof backendError === "string"
          ? backendError
          : "Could not send the reset email. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      headerTitle="Forgot password?"
      headerSubtitle="Reset access to your LinguaCoach learner account."
    >
      <h2 className="auth-form-title">Forgot password?</h2>
      <p className="auth-form-subtitle">
        Enter your account email and we will send you a secure reset link.
      </p>

      <form className="auth-form password-reset-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="forgot-email">Email</label>
          <input
            id="forgot-email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        {error && <p className="form-error" role="alert">{typeof error === "string" ? error : error?.detail || error?.title || error?.message || "The request failed. Please try again."}</p>}

        <button className="btn-primary" type="submit" disabled={isLoading}>
          {isLoading ? "Sending..." : "Send reset link"}
        </button>
      </form>

      <div className="auth-link-row password-reset-links">
        <Link to={resetPasswordUrl} className="auth-link">
          Go to Reset Password
        </Link>
        <Link to="/" className="auth-link">
          Back to login
        </Link>
      </div>
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
