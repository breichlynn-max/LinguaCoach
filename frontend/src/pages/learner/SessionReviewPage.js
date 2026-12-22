// quick lil note: this web page owns one main screen, so most user actions start around here.
// Learner page for reviewing one completed/in-progress practice session and its corrections.
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import LoadingCard from "../../components/common/LoadingCard";
import MessageBanner from "../../components/common/MessageBanner";
import { getLanguageLabel, getCefrLabel } from "../../utils/labels";

function SessionReviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { sessionToken, currentUser } = useAuth();

  const [sessionDetails, setSessionDetails] = useState(null);
  const [corrections, setCorrections] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const getCorrectionTypeClass = (type) => {
    if (type?.toLowerCase() === "grammar") {
      return "success";
    }

    if (type?.toLowerCase() === "pronunciation") {
      return "danger";
    }

    return "info";
  };

  const getEncouragementMessage = (score) => {
    if (score === null || score === undefined) {
      return "Nice effort! Keep practicing to improve.";
    }

    if (score >= 90) {
      return "Amazing job! You nailed this session.";
    }

    if (score >= 75) {
      return "Great work! You're making strong progress.";
    }

    if (score >= 60) {
      return "Nice effort! A bit more practice and you'll level up fast.";
    }

    return "Good start! Review your corrections and try again.";
  };

  useEffect(() => {
    const loadSessionReview = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const detailsResponse = await api.post("/practice/details", {
          sessionToken,
          sessionId: id,
        });

        const correctionsResponse = await api.post("/practice/corrections", {
          sessionToken,
          sessionId: id,
        });

        setSessionDetails(detailsResponse.data);
        setCorrections(correctionsResponse.data);
      } catch (err) {
        setError(err.response?.data || "Failed to load session review.");
      } finally {
        setIsLoading(false);
      }
    };

    loadSessionReview();
  }, [id, sessionToken]);

  const scoreValue =
    typeof sessionDetails?.overallScore === "number"
      ? Math.max(0, Math.min(100, sessionDetails.overallScore))
      : 0;
  const scoreLabel =
    sessionDetails?.overallScore === null ||
    sessionDetails?.overallScore === undefined
      ? "--"
      : `${Math.round(sessionDetails.overallScore)}%`;
  const learnerFirstName =
    currentUser?.fullName?.trim()?.split(" ")[0] ||
    currentUser?.username?.trim() ||
    "there";

  return (
    <LearnerLayout
      headerTitle="Lesson Results"
      headerSubtitle={sessionDetails?.scenarioTitle || "Loading..."}
    >
      <div className="learner-page-stack">
        <button className="back-link" onClick={() => navigate("/sessions")}>
          Back to Sessions
        </button>

        {isLoading && <LoadingCard text="Loading lesson results..." />}
        <MessageBanner type="error" text={error} />

        {!isLoading && !error && sessionDetails && (
          <>
            <div className="review-results-grid">
              <section className="section-card review-hero-card">
                <p className="review-hero-label">Lesson Complete</p>
                <div
                  className="review-score-circle"
                  style={{ "--score": `${scoreValue}%` }}
                >
                  <span>{scoreLabel}</span>
                </div>
                <h2 className="review-hero-title">
                  {sessionDetails.isCompleted
                    ? `Great job, ${learnerFirstName}!`
                    : getEncouragementMessage(sessionDetails.overallScore)}
                </h2>
                <p className="review-hero-subtitle">
                  {sessionDetails.isCompleted
                    ? "You completed a real conversation practice. Check your score and review cards to improve even more."
                    : `Scenario: ${sessionDetails.scenarioTitle}`}
                </p>
                {sessionDetails.isCompleted && (
                  <p className="review-hero-subtitle">
                    Scenario: {sessionDetails.scenarioTitle}
                  </p>
                )}
                <div className="review-badge-row">
                  {sessionDetails.language && (
                    <span className="badge">
                      {getLanguageLabel(sessionDetails.language)}
                    </span>
                  )}
                  {sessionDetails.cefrLevel && (
                    <span className="badge">
                      {getCefrLabel(sessionDetails.cefrLevel)}
                    </span>
                  )}
                </div>
              </section>

              <section className="section-card review-summary-card">
                <p className="continue-label">Session Summary</p>
                <h2>What happened</h2>

                <div className="summary-row">
                  <span>Started</span>
                  <strong>
                    {new Date(sessionDetails.startedAt).toLocaleString()}
                  </strong>
                </div>

                <div className="summary-row">
                  <span>Status</span>
                  <strong>
                    {sessionDetails.isCompleted ? "Completed" : "In Progress"}
                  </strong>
                </div>

                <div className="summary-row">
                  <span>Score</span>
                  <strong title="Score is based on completed turns, corrections, and language warnings.">
                    {scoreLabel}
                  </strong>
                </div>

                <p className="score-note">
                  Score is based on completed turns, corrections, and language warnings.
                </p>

                <div className="summary-row">
                  <span>Corrections</span>
                  <strong>{corrections.length}</strong>
                </div>
              </section>
            </div>

            <section>
              <div className="review-corrections-header">
                <p className="continue-label">Top Corrections</p>
                <h2>Review your strongest improvement opportunities</h2>
                <p>
                  Focus on the corrected version and explanation, then add the
                  items to your next review session.
                </p>
              </div>

              {corrections.length === 0 ? (
                <div className="section-card review-empty-card">
                  <div className="review-empty-icon">OK</div>
                  <div>
                    <h3>No corrections this time</h3>
                    <p>
                      Clean session. Keep the same clarity and confidence in
                      your next conversation.
                    </p>
                  </div>
                </div>
              ) : (
                corrections.slice(0, 5).map((correction) => (
                  <article
                    key={correction.correctionId}
                    className="section-card review-correction-card"
                  >
                    <div className="review-correction-top">
                      <span
                        className={`status-chip ${getCorrectionTypeClass(
                          correction.correctionType
                        )}`}
                      >
                        {correction.correctionType}
                      </span>

                      <span
                        className={`status-chip ${
                          correction.isApproved ? "success" : "neutral"
                        }`}
                      >
                        {correction.isApproved ? "Approved" : "Pending"}
                      </span>
                    </div>

                    <div className="correction-block">
                      <p className="correction-label">Original</p>
                      <p className="correction-text correction-old">
                        {correction.sourceText}
                      </p>
                    </div>

                    <div className="correction-block">
                      <p className="correction-label">Better version</p>
                      <p className="correction-text correction-new">
                        {correction.correctedText}
                      </p>
                    </div>

                    <div className="correction-block">
                      <p className="correction-label">Why</p>
                      <p className="correction-text">
                        {correction.explanation}
                      </p>
                    </div>
                  </article>
                ))
              )}
            </section>

            <div className="review-actions">
              <button className="btn-primary" onClick={() => navigate("/srs")}>
                Review Cards
              </button>

              <button className="btn-secondary" onClick={() => navigate("/home")}>
                Continue Learning
              </button>
            </div>
          </>
        )}
      </div>
    </LearnerLayout>
  );
}

export default SessionReviewPage;
