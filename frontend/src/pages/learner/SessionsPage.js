// quick lil note: this web page owns one main screen, so most user actions start around here.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import EmptyStateCard from "../../components/common/EmptyStateCard";

function SessionsPage() {
  const { sessionToken } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const getScoreLabel = (score) => {
    if (score === null || score === undefined) {
      return "--";
    }

    return `${Math.round(score)}%`;
  };

  const formatDate = (dateString) => {
    if (!dateString) {
      return "Unknown date";
    }

    return new Date(dateString).toLocaleDateString();
  };

  // Keep the newest visible card for each scenario, while preserving the real
  // sessionId behind the card so navigation still opens the correct session.
  const getLatestSessionsByScenario = (sessionItems) => {
    const latestByScenario = new Map();

    sessionItems.forEach((session) => {
      const scenarioKey =
        session.scenarioId ||
        session.scenarioID ||
        session.scenarioTitle?.trim().toLowerCase() ||
        session.sessionId;

      const existingSession = latestByScenario.get(scenarioKey);
      const sessionStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (!existingSession || sessionStartedAt > existingStartedAt) {
        latestByScenario.set(scenarioKey, session);
      }
    });

    return Array.from(latestByScenario.values()).sort(
      (a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0)
    );
  };

  const activeVisibleSessions = getLatestSessionsByScenario(
    sessions.filter((session) => !session.isCompleted)
  );

  const completedVisibleSessions = getLatestSessionsByScenario(
    sessions.filter((session) => session.isCompleted)
  );

  const openSession = (session) => {
    navigate(
      session.isCompleted
        ? `/sessions/${session.sessionId}`
        : `/practice/${session.sessionId}`
    );
  };

  const renderSessionCard = (session) => (
    <article
      key={session.sessionId}
      className={`section-card session-history-card ${
        session.isCompleted ? "completed-session-card" : "active-session-card"
      }`}
      onClick={() => openSession(session)}
    >
      <div className="session-card-top">
        <div className="session-card-copy">
          <p className="continue-label">Practice session</p>
          <h3 className="session-title">{session.scenarioTitle}</h3>
          <p className="session-meta">
            Started {formatDate(session.startedAt)}
          </p>
        </div>

        <div className="session-score-block">
          <span>Score</span>
          <strong>{getScoreLabel(session.overallScore)}</strong>
        </div>
      </div>

      <div className="session-card-footer">
        <span
          className={`status-chip ${
            session.isCompleted ? "success" : "warning"
          }`}
        >
          {session.isCompleted ? "Completed" : "In Progress"}
        </span>
        <button
          type="button"
          className="session-review-link"
          onClick={(event) => {
            event.stopPropagation();
            openSession(session);
          }}
        >
          {session.isCompleted ? "View Results" : "Continue Practice"}
        </button>
      </div>
    </article>
  );

  useEffect(() => {
    const loadSessionHistory = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const response = await api.post("/practice/history", {
          sessionToken: sessionToken,
        });

        setSessions(response.data);
      } catch (err) {
        setError(err.response?.data || "Failed to load session history.");
      } finally {
        setIsLoading(false);
      }
    };

    loadSessionHistory();
  }, [sessionToken]);

  return (
    <LearnerLayout
      headerTitle="Past Sessions"
      headerSubtitle="Review your learning history"
    >
      <div className="learner-page-stack">
        {isLoading && <LoadingCard text="Loading sessions..." />}

        <MessageBanner type="error" text={error} />

        {!isLoading && !error && sessions.length > 0 && (
          <MessageBanner
            type="success"
            text="Your active and completed practice sessions are saved here."
          />
        )}

        {!isLoading && !error && sessions.length === 0 && (
          <EmptyStateCard text="No past sessions found." />
        )}

        {!isLoading && !error && sessions.length > 0 && (
          <>
            <section>
              <h2 className="section-inline-title">Active Sessions</h2>
              {activeVisibleSessions.length > 0 ? (
                <div className="session-history-list">
                  {activeVisibleSessions.map(renderSessionCard)}
                </div>
              ) : (
                <EmptyStateCard text="No active sessions right now." />
              )}
            </section>

            <section>
              <h2 className="section-inline-title">Completed Sessions</h2>
              {completedVisibleSessions.length > 0 ? (
                <div className="session-history-list">
                  {completedVisibleSessions.map(renderSessionCard)}
                </div>
              ) : (
                <EmptyStateCard text="Completed sessions will appear here." />
              )}
            </section>
          </>
        )}
      </div>
    </LearnerLayout>
  );
}

export default SessionsPage;
