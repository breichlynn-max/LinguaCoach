// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator analytics page; it visualizes aggregate learning activity returned by the backend.
import { useEffect, useMemo, useState } from "react";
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

const formatDate = (value) => {
  if (!value) {
    return "—";
  }

  return new Date(value).toLocaleDateString();
};

function AnalyticsPage() {
  const { sessionToken } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadAnalytics = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const response = await api.post("/operator/analytics/dashboard", {
          sessionToken,
        });

        setDashboard(response.data);
      } catch (err) {
        setError(err.response?.data || "Failed to load analytics.");
      } finally {
        setIsLoading(false);
      }
    };

    loadAnalytics();
  }, [sessionToken]);

  const statusBars = useMemo(() => {
    if (!dashboard?.totalSessions) {
      return [];
    }

    return [
      {
        label: "Completed",
        value: dashboard.completedSessions || 0,
        percent: Math.round(((dashboard.completedSessions || 0) / dashboard.totalSessions) * 100),
      },
      {
        label: "In Progress",
        value: dashboard.inProgressSessions || 0,
        percent: Math.round(((dashboard.inProgressSessions || 0) / dashboard.totalSessions) * 100),
      },
    ];
  }, [dashboard]);

  const maxScenarioUsage = Math.max(
    ...(dashboard?.scenarioUsage || []).map((item) => item.sessionCount),
    1
  );

  const kpiCards = dashboard
    ? [
        { label: "Total Sessions", value: dashboard.totalSessions },
        { label: "Completed Sessions", value: dashboard.completedSessions },
        { label: "In Progress Sessions", value: dashboard.inProgressSessions },
        { label: "Average Score", value: formatScore(dashboard.averageScore) },
        { label: "Active Learners", value: dashboard.activeLearners },
        { label: "Total Scenarios", value: dashboard.totalScenarios },
      ]
    : [];

  return (
    <OperatorLayout
      pageTitle="Analytics"
      pageSubtitle="Platform performance and insights"
    >
      {isLoading && (
        <div className="section-card">
          <p style={{ margin: 0 }}>Loading analytics...</p>
        </div>
      )}

      {error && (
        <div className="section-card">
          <p style={{ margin: 0, color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && dashboard && (
        <>
          <div className="analytics-kpi-grid">
            {kpiCards.map((card) => (
              <div key={card.label} className="section-card analytics-kpi-card">
                <p>{card.label}</p>
                <strong>{card.value}</strong>
              </div>
            ))}
          </div>

          <div className="analytics-grid">
            <section className="section-card">
              <h2 style={{ marginTop: 0 }}>Sessions by Status</h2>
              {statusBars.length === 0 ? (
                <p style={{ margin: 0, color: "var(--color-text-soft)" }}>
                  No sessions yet.
                </p>
              ) : (
                statusBars.map((item) => (
                  <div key={item.label} className="analytics-bar-row">
                    <div className="analytics-bar-label">
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                    <div className="analytics-bar-track">
                      <span style={{ width: `${item.percent}%` }} />
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="section-card">
              <h2 style={{ marginTop: 0 }}>Scenario Usage</h2>
              {(dashboard.scenarioUsage || []).length === 0 ? (
                <p style={{ margin: 0, color: "var(--color-text-soft)" }}>
                  No scenario usage yet.
                </p>
              ) : (
                dashboard.scenarioUsage.map((item) => {
                  const percent = Math.round((item.sessionCount / maxScenarioUsage) * 100);

                  return (
                    <div key={item.scenarioId} className="analytics-bar-row">
                      <div className="analytics-bar-label">
                        <span>{item.scenarioTitle}</span>
                        <strong>{item.sessionCount}</strong>
                      </div>
                      <div className="analytics-bar-track">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </div>

          <section className="section-card" style={{ marginTop: "24px" }}>
            <h2 style={{ marginTop: 0 }}>Average Score by Scenario</h2>
            {(dashboard.scenarioAverageScores || []).length === 0 ? (
              <p style={{ margin: 0, color: "var(--color-text-soft)" }}>
                No scored sessions yet.
              </p>
            ) : (
              <div className="analytics-table-list">
                {dashboard.scenarioAverageScores.map((item) => (
                  <div key={item.scenarioId} className="analytics-table-row">
                    <span>{item.scenarioTitle}</span>
                    <strong>{formatScore(item.averageScore)}</strong>
                    <span>{item.scoredSessionCount} scored</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="section-card" style={{ marginTop: "24px" }}>
            <h2 style={{ marginTop: 0 }}>Recent Activity</h2>
            {(dashboard.recentActivity || []).length === 0 ? (
              <p style={{ margin: 0, color: "var(--color-text-soft)" }}>
                No recent activity yet.
              </p>
            ) : (
              <div className="analytics-activity-table">
                <div className="analytics-activity-header">
                  <div>Learner</div>
                  <div>Scenario</div>
                  <div>Date</div>
                  <div>Status</div>
                  <div>Score</div>
                </div>
                {dashboard.recentActivity.map((item) => (
                  <div key={item.sessionId} className="analytics-activity-row">
                    <div>
                      <strong>{item.learnerFullName}</strong>
                      <p className="operator-table-subtext">@{item.learnerUsername}</p>
                    </div>
                    <div>{item.scenarioTitle}</div>
                    <div>{formatDate(item.startedAt)}</div>
                    <div>{item.isCompleted ? "Completed" : "In Progress"}</div>
                    <div>{formatScore(item.overallScore)}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </OperatorLayout>
  );
}

export default AnalyticsPage;
