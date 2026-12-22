// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator page for listing learner practice sessions and opening each session's details.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import OperatorLayout from "../../layouts/OperatorLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

function SessionsManagementPage() {
  const { sessionToken } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const formatDate = (value) => {
    if (!value) {
      return "—";
    }

    return new Date(value).toLocaleDateString();
  };

  const getScoreLabel = (score) => {
    if (score === null || score === undefined) {
      return "—";
    }

    const numericScore = Number(score);

    if (Number.isNaN(numericScore)) {
      return "â€”";
    }

    return `${Number.isInteger(numericScore) ? numericScore : numericScore.toFixed(1)}%`;
  };

  const visibleSessions = useMemo(() => {
    if (statusFilter === "completed") {
      return sessions.filter((session) => session.isCompleted);
    }

    if (statusFilter === "progress") {
      return sessions.filter((session) => !session.isCompleted);
    }

    return sessions;
  }, [sessions, statusFilter]);

  useEffect(() => {
    const loadSessions = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const response = await api.post("/operator/sessions/list", {
          sessionToken,
          userId: null,
          scenarioId: null,
          isCompleted: null,
        });

        setSessions(response.data);
      } catch (err) {
        setError(err.response?.data || "Failed to load sessions.");
      } finally {
        setIsLoading(false);
      }
    };

    loadSessions();
  }, [sessionToken]);

  return (
    <OperatorLayout
      pageTitle="Sessions"
      pageSubtitle="Review learner practice sessions"
    >
      {isLoading && (
        <div className="section-card">
          <p style={{ margin: 0 }}>Loading sessions...</p>
        </div>
      )}

      {error && (
        <div className="section-card">
          <p style={{ margin: 0, color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && (
        <div className="operator-filter-tabs">
          <button
            className={statusFilter === "all" ? "active" : ""}
            onClick={() => setStatusFilter("all")}
            type="button"
          >
            All
          </button>
          <button
            className={statusFilter === "progress" ? "active" : ""}
            onClick={() => setStatusFilter("progress")}
            type="button"
          >
            In Progress
          </button>
          <button
            className={statusFilter === "completed" ? "active" : ""}
            onClick={() => setStatusFilter("completed")}
            type="button"
          >
            Completed
          </button>
        </div>
      )}

      {!isLoading && !error && visibleSessions.length === 0 && (
        <div className="section-card">
          <p style={{ margin: 0 }}>No sessions found.</p>
        </div>
      )}

      {!isLoading && !error && visibleSessions.length > 0 && (
        <div className="operator-table-card section-card">
          <div className="operator-table-header">
            <div>Learner</div>
            <div>Scenario</div>
            <div>Date</div>
            <div>Score</div>
            <div>Status</div>
          </div>

          {visibleSessions.map((session) => (
            <div
              key={session.sessionId}
              className="operator-table-row"
              onClick={() => navigate(`/operator/sessions/${session.sessionId}`)}
            >
              <div>
                <strong>{session.learnerFullName}</strong>
                <p className="operator-table-subtext">@{session.learnerUsername}</p>
              </div>

              <div>{session.scenarioTitle}</div>

              <div>{formatDate(session.startedAt)}</div>

              <div>{getScoreLabel(session.overallScore)}</div>

              <div>
                <span
                  className={`operator-status-badge ${
                    session.isCompleted ? "done" : "progress"
                  }`}
                >
                  {session.isCompleted ? "Completed" : "In Progress"}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </OperatorLayout>
  );
}

export default SessionsManagementPage;
