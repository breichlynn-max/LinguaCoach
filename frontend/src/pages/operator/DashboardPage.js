// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator dashboard page; it summarizes sessions, scores, activity, scenarios, and SRS statistics.
import { useEffect, useState } from "react";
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

function DashboardPage() {
  const { sessionToken } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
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
        setError(err.response?.data || "Failed to load dashboard.");
      } finally {
        setIsLoading(false);
      }
    };

    loadDashboard();
  }, [sessionToken]);

  return (
    <OperatorLayout
      pageTitle="Dashboard"
      pageSubtitle="Overview of platform activity"
    >
      {isLoading && (
        <div className="section-card">
          <p style={{ margin: 0 }}>Loading dashboard...</p>
        </div>
      )}

      {error && (
        <div className="section-card">
          <p style={{ margin: 0, color: "var(--color-danger)" }}>{error}</p>
        </div>
      )}

      {!isLoading && !error && dashboard && (
        <>
          <div className="operator-dashboard-kpis"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: "20px",
              marginBottom: "28px",
            }}
          >
            <div className="section-card">
              <h3 style={{ marginTop: 0, marginBottom: "10px" }}>Total Sessions</h3>
              <div style={{ fontSize: "2.5rem", fontWeight: "700" }}>
                {dashboard.totalSessions}
              </div>
            </div>

            <div className="section-card">
              <h3 style={{ marginTop: 0, marginBottom: "10px" }}>Average Score</h3>
              <div style={{ fontSize: "2.5rem", fontWeight: "700" }}>
                {formatScore(dashboard.averageScore)}
              </div>
            </div>

            <div className="section-card">
              <h3 style={{ marginTop: 0, marginBottom: "10px" }}>Completed Sessions</h3>
              <div style={{ fontSize: "2.5rem", fontWeight: "700" }}>
                {dashboard.completedSessions}
              </div>
            </div>

            <div className="section-card">
              <h3 style={{ marginTop: 0, marginBottom: "10px" }}>Active Learners</h3>
              <div style={{ fontSize: "2.5rem", fontWeight: "700" }}>
                {dashboard.activeLearners}
              </div>
            </div>
          </div>

          <div className="section-card">
            <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Scenario Usage</h2>

            {dashboard.scenarioUsage.length === 0 ? (
              <p style={{ margin: 0 }}>No scenario usage found.</p>
            ) : (
              dashboard.scenarioUsage.map((item) => (
                <div
                  key={item.scenarioId}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "14px 0",
                    borderBottom: "1px solid #e5e7eb",
                  }}
                >
                  <span>{item.scenarioTitle}</span>
                  <strong>{item.sessionCount} sessions</strong>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </OperatorLayout>
  );
}

export default DashboardPage;
