// quick lil note: this web page owns one main screen, so most user actions start around here.
// Reset-password page; validates the reset token and stores a new password.
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../../layouts/AuthLayout";
import api from "../../services/api";

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [resetToken, setResetToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    if (!successMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      navigate("/");
    }, 1800);

    return () => window.clearTimeout(timeoutId);
  }, [navigate, successMessage]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccessMessage("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!resetToken.trim()) {
      setError("Please enter your reset token.");
      return;
    }

    if (!newPassword.trim()) {
      setError("Please enter a new password.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await api.post("/auth/reset-password", {
        email: email.trim(),
        resetToken: resetToken.trim(),
        newPassword,
        confirmNewPassword,
      });

      setSuccessMessage(
        response.data?.message ||
          "Password updated successfully. You can now log in."
      );
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      const backendError = err.response?.data;

      setError(
        backendError?.message ||
          (typeof backendError === "string" ? backendError : "") ||
          "Could not reset password. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      headerTitle="Reset password"
      headerSubtitle="Choose a new password for your LinguaCoach account."
    >
      <h2 className="auth-form-title">Reset password</h2>
      <p className="auth-form-subtitle">
        Use the link or token from your email, then set a new password.
      </p>

      <form className="auth-form password-reset-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="reset-email">Email</label>
          <input
            id="reset-email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="reset-token">Reset Token</label>
          <input
            id="reset-token"
            className="input"
            placeholder="Paste your reset token"
            value={resetToken}
            onChange={(event) => setResetToken(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="new-password">New Password</label>
          <input
            id="new-password"
            type="password"
            className="input"
            placeholder="Enter new password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
        </div>

        <div className="form-group">
          <label htmlFor="confirm-new-password">Confirm New Password</label>
          <input
            id="confirm-new-password"
            type="password"
            className="input"
            placeholder="Confirm new password"
            value={confirmNewPassword}
            onChange={(event) => setConfirmNewPassword(event.target.value)}
          />
        </div>

        {error && <p className="form-error" role="alert">{typeof error === "string" ? error : error?.detail || error?.title || error?.message || "The request failed. Please try again."}</p>}
        {successMessage && (
          <p className="form-success">{successMessage}</p>
        )}

        <button className="btn-primary" type="submit" disabled={isLoading}>
          {isLoading ? "Updating..." : "Reset Password"}
        </button>
      </form>

      <div className="auth-link-row">
        <Link to="/" className="auth-link">
          Back to login
        </Link>
      </div>
    </AuthLayout>
  );
}

export default ResetPasswordPage;
