// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator page for reviewing one practice session, its transcript, and its corrections.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import OperatorLayout from "../../layouts/OperatorLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const formatScore = (score) => {
  if (score === null || score === undefined) {
    return "—";
  }

  const numericScore = Number(score);

  if (Number.isNaN(numericScore)) {
    return "—";
  }

  return `${Number.isInteger(numericScore) ? numericScore : numericScore.toFixed(1)}%`;
};

function SessionDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { sessionToken } = useAuth();

  const [sessionDetails, setSessionDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const getCorrectionTypeColor = (type) => {
    if (type?.toLowerCase() === "grammar") {
      return { background: "#dcfce7", color: "#10b981" };
    }

    if (type?.toLowerCase() === "pronunciation") {
      return { background: "#fee2e2", color: "#ef4444" };
    }

    return { background: "#ede9fe", color: "#7c3aed" };
  };

  useEffect(() => {
    const loadSessionDetails = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const response = await api.post("/operator/sessions/details", {
          sessionToken,
          sessionId: id,
        });

        setSessionDetails(response.data);
      } catch (err) {
        setError(err.response?.data || "Failed to load session details.");
      } finally {
        setIsLoading(false);
      }
    };

    loadSessionDetails();
  }, [id, sessionToken]);

  return (
    <OperatorLayout
      pageTitle="Session Details"
      pageSubtitle="Review learner session activity and corrections"
    >
      <button
        onClick={() => navigate("/operator/sessions")}
        style={{
          border: "none",
          background: "transparent",
          color: "var(--color-primary)",
          fontWeight: "700",
          marginBottom: "16px",
          cursor: "pointer",
          padding: 0,
        }}
      >
        ← Back to Sessions
      </button>

      {isLoading && (
        <div className="section-card">
          <p style={{ margin: 0 }}>Loading session details...</p>
        </div>
      )}

      {error && (
        <div className="section-card">
          <p style={{ margin: 0, color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && sessionDetails && (
        <>
          <div className="operator-detail-grid">
            <div className="section-card">
              <h2 style={{ marginTop: 0 }}>Learner</h2>
              <p><strong>Name:</strong> {sessionDetails.learnerFullName}</p>
              <p><strong>Username:</strong> @{sessionDetails.learnerUsername}</p>
              <p style={{ marginBottom: 0 }}>
                <strong>Email:</strong> {sessionDetails.learnerEmail}
              </p>
            </div>

            <div className="section-card">
              <h2 style={{ marginTop: 0 }}>Session Summary</h2>
              <p><strong>Scenario:</strong> {sessionDetails.scenarioTitle}</p>
              <p><strong>Started:</strong> {new Date(sessionDetails.startedAt).toLocaleString()}</p>
              <p><strong>Status:</strong> {sessionDetails.isCompleted ? "Completed" : "In Progress"}</p>
              <p style={{ marginBottom: 0 }}>
                <strong>Score:</strong> {formatScore(sessionDetails.overallScore)}
              </p>
            </div>
          </div>

          <div style={{ marginTop: "24px" }}>
            <h2 style={{ marginBottom: "14px" }}>Transcript</h2>

            {sessionDetails.utterances.length === 0 ? (
              <div className="section-card">
                <p style={{ margin: 0 }}>No utterances found.</p>
              </div>
            ) : (
              sessionDetails.utterances.map((utterance) => (
                <div
                  key={utterance.utteranceId}
                  className="section-card"
                  style={{ marginBottom: "14px" }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "10px",
                      gap: "12px",
                    }}
                  >
                    <strong>{utterance.speaker}</strong>
                    <span style={{ color: "var(--color-text-soft)" }}>
                      Turn {utterance.sequenceNumber}
                    </span>
                  </div>

                  <p style={{ margin: 0 }}>{utterance.text}</p>
                </div>
              ))
            )}
          </div>

          <div style={{ marginTop: "28px" }}>
            <h2 style={{ marginBottom: "14px" }}>Corrections</h2>

            {sessionDetails.corrections.length === 0 ? (
              <div className="section-card">
                <p style={{ margin: 0 }}>No corrections found.</p>
              </div>
            ) : (
              sessionDetails.corrections.map((correction) => {
                const tagStyle = getCorrectionTypeColor(correction.correctionType);

                return (
                  <div
                    key={correction.correctionId}
                    className="section-card"
                    style={{ marginBottom: "14px" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "12px",
                        flexWrap: "wrap",
                        marginBottom: "14px",
                      }}
                    >
                      <span
                        style={{
                          padding: "8px 14px",
                          borderRadius: "999px",
                          background: tagStyle.background,
                          color: tagStyle.color,
                          fontWeight: "700",
                        }}
                      >
                        {correction.correctionType}
                      </span>

                      <span
                        className={`operator-status-badge ${
                          correction.isApproved ? "done" : "progress"
                        }`}
                      >
                        {correction.isApproved ? "Approved" : "Pending"}
                      </span>
                    </div>

                    <p><strong>Original:</strong> {correction.sourceText}</p>
                    <p><strong>Corrected:</strong> {correction.correctedText}</p>
                    <p style={{ marginBottom: 0 }}>
                      <strong>Explanation:</strong> {correction.explanation}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </OperatorLayout>
  );
}

export default SessionDetailsPage;
