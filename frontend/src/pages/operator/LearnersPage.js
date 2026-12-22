// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator page for viewing registered learners and their basic progress information.
import { useEffect, useMemo, useState } from "react";
import OperatorLayout from "../../layouts/OperatorLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

function LearnersPage() {
  const { sessionToken } = useAuth();

  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadLearners = async () => {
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
        setError(err.response?.data || "Failed to load learners.");
      } finally {
        setIsLoading(false);
      }
    };

    loadLearners();
  }, [sessionToken]);

  const learners = useMemo(() => {
    const grouped = new Map();

    sessions.forEach((session) => {
      const existing = grouped.get(session.userId);

      if (!existing) {
        grouped.set(session.userId, {
          userId: session.userId,
          fullName: session.learnerFullName,
          username: session.learnerUsername,
          sessionsCount: 1,
          completedCount: session.isCompleted ? 1 : 0,
          latestScenarioTitle: session.scenarioTitle,
        });
      } else {
        existing.sessionsCount += 1;

        if (session.isCompleted) {
          existing.completedCount += 1;
        }

        if (!existing.latestScenarioTitle) {
          existing.latestScenarioTitle = session.scenarioTitle;
        }
      }
    });

    return Array.from(grouped.values());
  }, [sessions]);

  return (
    <OperatorLayout
      pageTitle="Learners"
      pageSubtitle="Monitor learner progress and activity"
    >
      {isLoading && (
        <div className="section-card">
          <p style={{ margin: 0 }}>Loading learners...</p>
        </div>
      )}

      {error && (
        <div className="section-card">
          <p style={{ margin: 0, color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && learners.length === 0 && (
        <div className="section-card">
          <p style={{ margin: 0 }}>No learners found.</p>
        </div>
      )}

      {!isLoading && !error && learners.length > 0 && (
        <div className="operator-cards-grid">
          {learners.map((learner) => (
            <div key={learner.userId} className="section-card operator-info-card">
              <div className="operator-avatar-circle">
                {learner.fullName?.charAt(0)?.toUpperCase() || "L"}
              </div>

              <h3 style={{ marginBottom: "6px" }}>{learner.fullName}</h3>
              <p style={{ color: "var(--color-text-soft)", marginTop: 0 }}>
                @{learner.username}
              </p>

              <div className="operator-stats-list">
                <div className="operator-stat-row">
                  <span>Total Sessions</span>
                  <strong>{learner.sessionsCount}</strong>
                </div>

                <div className="operator-stat-row">
                  <span>Completed</span>
                  <strong>{learner.completedCount}</strong>
                </div>

                <div className="operator-stat-row">
                  <span>Latest Scenario</span>
                  <strong>{learner.latestScenarioTitle || "—"}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </OperatorLayout>
  );
}

export default LearnersPage;