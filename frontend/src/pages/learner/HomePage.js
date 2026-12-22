// quick lil note: this web page owns one main screen, so most user actions start around here.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import EmptyStateCard from "../../components/common/EmptyStateCard";
import SectionHeader from "../../components/common/SectionHeader";
import { getLanguageLabel, getCefrLabel } from "../../utils/labels";

const MAX_ACTIVE_CUSTOM_SCENARIO_SESSIONS = 7;
const SCENARIO_GENERATION_FRIENDLY_ERROR =
  "We could not create this scenario right now. Try a simpler topic, or use one of the starter lessons.";
const EXISTING_SCENARIO_MESSAGE =
  "This practice scenario already exists. You can start it from Available Lessons.";

// These titles identify the starter daily path that every learner sees.
const DEFAULT_PATH_TITLES = [
  "restaurant",
  "hotel",
  "pharmacy",
];

// Scenario keys let the frontend compare data returned by different endpoints.
// Some responses use scenarioId, some use id, and older ones may only include a title.
const getScenarioKey = (item) => {
  return (
    item?.scenarioId ||
    item?.scenarioID ||
    item?.id ||
    item?.scenarioTitle?.trim().toLowerCase() ||
    item?.title?.trim().toLowerCase() ||
    ""
  );
};

const getScenarioTitleKey = (item) => {
  return (item?.scenarioTitle || item?.title || "").trim().toLowerCase();
};

const isDefaultPathScenario = (scenario) => {
  const title = scenario?.title?.trim().toLowerCase() || "";
  return DEFAULT_PATH_TITLES.some((defaultTitle) => title.includes(defaultTitle));
};

const getDefaultPathOrder = (scenario) => {
  const title = scenario?.title?.trim().toLowerCase() || "";
  const index = DEFAULT_PATH_TITLES.findIndex((defaultTitle) =>
    title.includes(defaultTitle)
  );

  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
};

const getStartOfCurrentWeek = () => {
  const today = new Date();
  const start = new Date(today);
  const day = start.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  start.setDate(start.getDate() + diffToMonday);
  start.setHours(0, 0, 0, 0);

  return start;
};

const getStartOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

// Split comma/semicolon/new-line vocabulary text into short display chips.
const splitVocabulary = (value) => {
  if (!value) {
    return [];
  }

  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 5);
};

const getScoreLabel = (score) => {
  if (score === null || score === undefined) {
    return "";
  }

  return `${Math.round(score)}%`;
};

function HomePage() {
  const { sessionToken, currentUser, updateCurrentUserProfile } = useAuth();
  const navigate = useNavigate();

  // API state loaded from /scenarios/list, /practice/history, and /learners/profile.
  const [scenarios, setScenarios] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [startingScenarioId, setStartingScenarioId] = useState("");
  const [isGeneratingScenario, setIsGeneratingScenario] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [aiScenarioForm, setAiScenarioForm] = useState({
    targetLanguage: "French",
    level: "A2",
    topic: "",
    goal: "",
  });

  // Initial page load. The home page needs scenario and session data before it can
  // decide which lessons are available, active, completed, or locked.
  useEffect(() => {
    const loadHomeData = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const [scenariosResponse, sessionsResponse] = await Promise.all([
          api.post("/scenarios/list", { sessionToken }),
          api.post("/practice/history", { sessionToken }),
        ]);

        setScenarios(scenariosResponse.data);
        setSessions(sessionsResponse.data);

        try {
          const profileResponse = await api.post("/learners/profile", {
            sessionToken,
          });

          setProfile(profileResponse.data);
          updateCurrentUserProfile(profileResponse.data);
        } catch {
          setProfile(null);
        }
      } catch (err) {
        setError(err.response?.data || "Failed to load home data.");
      } finally {
        setIsLoading(false);
      }
    };

    loadHomeData();
  }, [sessionToken, updateCurrentUserProfile]);

  // Derived dashboard data. These values are calculated from API state so they
  // automatically update when scenarios or sessions change.
  const uniqueScenarios = useMemo(() => {
    const scenarioMap = new Map();

    scenarios.forEach((scenario) => {
      const key = getScenarioTitleKey(scenario) || getScenarioKey(scenario);

      if (key && !scenarioMap.has(key)) {
        scenarioMap.set(key, scenario);
      }
    });

    return Array.from(scenarioMap.values());
  }, [scenarios]);

  const activeSessionByScenarioKey = useMemo(() => {
    const activeSessions = new Map();

    sessions.forEach((session) => {
      if (session.isCompleted) {
        return;
      }

      const key = getScenarioKey(session);
      const existingSession = activeSessions.get(key);
      const currentStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (key && (!existingSession || currentStartedAt > existingStartedAt)) {
        activeSessions.set(key, session);
      }
    });

    return activeSessions;
  }, [sessions]);

  const activeCustomScenarioCount = useMemo(() => {
    let count = 0;

    activeSessionByScenarioKey.forEach((session, scenarioKey) => {
      const matchingScenario =
        uniqueScenarios.find((scenario) => getScenarioKey(scenario) === scenarioKey) ||
        { title: session.scenarioTitle };

      if (!isDefaultPathScenario(matchingScenario)) {
        count += 1;
      }
    });

    return count;
  }, [activeSessionByScenarioKey, uniqueScenarios]);

  const pathItems = useMemo(() => {
    return uniqueScenarios.map((scenario, index) => {
      const scenarioKey = getScenarioKey(scenario);

      return {
        ...scenario,
        order: index + 1,
        scenarioKey,
      };
    });
  }, [uniqueScenarios]);

  const defaultPathItems = useMemo(() => {
    return pathItems
      .filter(isDefaultPathScenario)
      .sort((a, b) => getDefaultPathOrder(a) - getDefaultPathOrder(b))
      .slice(0, 3)
      .map((item, index) => ({
        ...item,
        order: index + 1,
      }));
  }, [pathItems]);

  const startOfToday = useMemo(getStartOfToday, []);
  const completedTodayByScenarioKey = useMemo(() => {
    const completedToday = new Map();

    sessions.forEach((session) => {
      if (!session.isCompleted) {
        return;
      }

      const completedDate = new Date(session.endedAt || session.startedAt || 0);

      if (completedDate < startOfToday) {
        return;
      }

      const key = getScenarioKey(session);
      const existingSession = completedToday.get(key);
      const currentStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (key && (!existingSession || currentStartedAt > existingStartedAt)) {
        completedToday.set(key, session);
      }
    });

    return completedToday;
  }, [sessions, startOfToday]);

  const dailyPathItems = useMemo(() => {
    return defaultPathItems.map((item, index) => {
      const previousItems = defaultPathItems.slice(0, index);
      const previousLessonsDoneToday = previousItems.every((previousItem) =>
        completedTodayByScenarioKey.has(previousItem.scenarioKey)
      );
      const latestCompletedTodaySession = completedTodayByScenarioKey.get(
        item.scenarioKey
      );
      const canCountCompletionToday =
        Boolean(latestCompletedTodaySession) &&
        (index === 0 || previousLessonsDoneToday);

      return {
        ...item,
        isUnlockedToday: index === 0 || previousLessonsDoneToday,
        isCompletedToday: canCountCompletionToday,
        latestCompletedTodaySession: canCountCompletionToday
          ? latestCompletedTodaySession
          : null,
        previousTitle: defaultPathItems[index - 1]?.title || "",
      };
    });
  }, [completedTodayByScenarioKey, defaultPathItems]);

  const currentScenario =
    dailyPathItems.find((item) => item.isUnlockedToday && !item.isCompletedToday) ||
    dailyPathItems[0] ||
    null;

  const completedCount = dailyPathItems.filter((item) => item.isCompletedToday).length;
  const startOfWeek = useMemo(getStartOfCurrentWeek, []);
  const weeklyCompletedCount = useMemo(() => {
    const completedThisWeek = new Set();

    sessions.forEach((session) => {
      if (!session.isCompleted) {
        return;
      }

      // Prefer completion time; fall back to start time for older responses.
      const completedDate = new Date(session.endedAt || session.startedAt || 0);

      if (completedDate >= startOfWeek) {
        completedThisWeek.add(getScenarioKey(session) || session.sessionId);
      }
    });

    return completedThisWeek.size;
  }, [sessions, startOfWeek]);
  const progressPercent =
    dailyPathItems.length > 0
      ? Math.round((completedCount / dailyPathItems.length) * 100)
      : 0;
  const remainingCount = Math.max(dailyPathItems.length - completedCount, 0);
  const canGenerateAiScenario =
    activeCustomScenarioCount < MAX_ACTIVE_CUSTOM_SCENARIO_SESSIONS;
  const activeVisibleSessions = useMemo(() => {
    return Array.from(activeSessionByScenarioKey.values()).sort(
      (a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0)
    );
  }, [activeSessionByScenarioKey]);
  const activeScenarioTitleKeys = useMemo(() => {
    return new Set(
      activeVisibleSessions
        .map((session) => getScenarioTitleKey(session))
        .filter(Boolean)
    );
  }, [activeVisibleSessions]);
  const completedVisibleSessions = useMemo(() => {
    const completedSessions = new Map();

    sessions.forEach((session) => {
      if (!session.isCompleted) {
        return;
      }

      const key = getScenarioKey(session);
      const existingSession = completedSessions.get(key);
      const currentStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (key && (!existingSession || currentStartedAt > existingStartedAt)) {
        completedSessions.set(key, session);
      }
    });

    return Array.from(completedSessions.values()).sort(
      (a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0)
    );
  }, [sessions]);
  const completedScenarioKeys = useMemo(() => {
    return new Set(
      completedVisibleSessions
        .map((session) => getScenarioKey(session))
        .filter(Boolean)
    );
  }, [completedVisibleSessions]);
  const completedScenarioTitleKeys = useMemo(() => {
    return new Set(
      completedVisibleSessions
        .map((session) => getScenarioTitleKey(session))
        .filter(Boolean)
    );
  }, [completedVisibleSessions]);
  const availableLessonItems = useMemo(() => {
    return defaultPathItems.filter((item) => {
      const titleKey = getScenarioTitleKey(item);
      const isActive =
        activeSessionByScenarioKey.has(item.scenarioKey) ||
        activeScenarioTitleKeys.has(titleKey);
      const isCompleted =
        completedScenarioKeys.has(item.scenarioKey) ||
        completedScenarioTitleKeys.has(titleKey);

      return !isActive && !isCompleted;
    });
  }, [
    activeScenarioTitleKeys,
    activeSessionByScenarioKey,
    completedScenarioKeys,
    completedScenarioTitleKeys,
    defaultPathItems,
  ]);
  const learnerName =
    profile?.fullName?.trim() ||
    currentUser?.fullName?.trim() ||
    profile?.username?.trim() ||
    currentUser?.username?.trim() ||
    "there";
  const reviewCardLabel = sessions.length === 0 ? "Start with your first cards" : "Review saved corrections";
  const weeklyLabel =
    weeklyCompletedCount === 0
      ? "No completed practice sessions this week"
      : `${weeklyCompletedCount} completed practice session${weeklyCompletedCount === 1 ? "" : "s"} this week`;

  const handleAiScenarioChange = (field, value) => {
    setAiScenarioForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleScenarioGenerateKeyDown = (event) => {
    if (event.key !== "Enter") {
      return;
    }

    const tagName = event.target?.tagName?.toLowerCase();

    if (tagName === "textarea") {
      return;
    }

    if (tagName === "input" || tagName === "select") {
      event.preventDefault();
    }
  };

  // Starts or resumes one scenario, then moves the learner to the live practice route.
  const handleStartPractice = async (scenarioId, forceNewAttempt = false) => {
    try {
      setStartingScenarioId(scenarioId);
      setSuccessMessage("");
      setErrorMessage("");

      const response = await api.post("/practice/start", {
        sessionToken,
        scenarioId,
        forceNewAttempt,
      });

      navigate(`/practice/${response.data.sessionId}`);
    } catch (err) {
      setErrorMessage(err.response?.data || "Failed to start practice session.");
    } finally {
      setStartingScenarioId("");
    }
  };

  // Creates a learner-requested AI scenario. If the backend returns an existing scenario,
  // the UI shows a friendly message instead of starting a duplicate session.
  const handleGenerateAiScenario = async () => {
    if (!canGenerateAiScenario) {
      setErrorMessage(
        "You have 7 active custom scenarios. Complete one before creating a new custom scenario."
      );
      return;
    }

    try {
      setIsGeneratingScenario(true);
      setSuccessMessage("");
      setErrorMessage("");

      const response = await api.post("/ai/generate-learner-scenario", {
        sessionToken,
        targetLanguage: aiScenarioForm.targetLanguage,
        level: aiScenarioForm.level,
        topic: aiScenarioForm.topic,
        goal: aiScenarioForm.goal,
      });

      const scenarioId = response.data?.scenarioId;
      const responseMessage = response.data?.message || "";

      if (!scenarioId) {
        throw new Error("The practice scenario was generated but could not be opened.");
      }

      if (responseMessage === EXISTING_SCENARIO_MESSAGE) {
        setSuccessMessage(EXISTING_SCENARIO_MESSAGE);
        return;
      }

      setSuccessMessage("Practice scenario generated. Starting practice...");

      await handleStartPractice(scenarioId, true);
    } catch (err) {
      const apiMessage = err.response?.data?.message || err.response?.data || "";

      if (apiMessage === EXISTING_SCENARIO_MESSAGE) {
        setSuccessMessage(EXISTING_SCENARIO_MESSAGE);
        setErrorMessage("");
        return;
      }

      setErrorMessage(SCENARIO_GENERATION_FRIENDLY_ERROR);
    } finally {
      setIsGeneratingScenario(false);
    }
  };

  // Renders the correct button set for each lesson card:
  // locked, completed today, active session, or available to start.
  const renderPracticeButtons = (scenario) => {
    const activeSession = activeSessionByScenarioKey.get(getScenarioKey(scenario));
    const isStarting = startingScenarioId === scenario.id;

    if (scenario.isCompletedToday) {
      return (
        <div className="completed-card-actions">
          {getScoreLabel(scenario.latestCompletedTodaySession?.overallScore) && (
            <span className="completed-score-pill">
              Score {getScoreLabel(scenario.latestCompletedTodaySession.overallScore)}
            </span>
          )}
          {scenario.latestCompletedTodaySession?.sessionId && (
            <button
              className="btn-primary"
              onClick={() =>
                navigate(`/sessions/${scenario.latestCompletedTodaySession.sessionId}`)
              }
            >
              View Results
            </button>
          )}
          <button
            className="btn-secondary practice-again-button"
            onClick={() => handleStartPractice(scenario.id, true)}
            disabled={isStarting || !scenario.id}
          >
            {isStarting ? "Starting..." : "Practice Again"}
          </button>
        </div>
      );
    }

    if (scenario.isUnlockedToday === false) {
      return (
        <div className="daily-lock-note">
          <button className="btn-secondary" disabled>
            Locked
          </button>
          <span>
            Complete {scenario.previousTitle || "the previous lesson"} today to unlock this lesson.
          </span>
        </div>
      );
    }

    if (activeSession) {
      return (
        <div className="practice-actions-row compact">
          <button
            className="btn-primary"
            onClick={() => navigate(`/practice/${activeSession.sessionId}`)}
            disabled={isStarting}
          >
            Continue Practice
          </button>
        </div>
      );
    }

    return (
      <button
        className="btn-primary"
        onClick={() => handleStartPractice(scenario.id)}
        disabled={isStarting || !scenario.id}
      >
        {isStarting ? "Starting..." : "Start Practice"}
      </button>
    );
  };

  const renderScenarioCard = (
    item,
    {
      label = `Lesson ${item.order || ""}`.trim(),
      statusLabel = "Available",
      statusClass = "upcoming",
      showActions = true,
      extraAction = null,
      cardClass = "",
    } = {}
  ) => (
    <article className={`section-card path-card scenario-entry-card ${cardClass}`}>
      <div className="path-card-header">
        <div>
          <p className="path-step-label">{label}</p>
          <h3 className="path-card-title">{item.title}</h3>
        </div>

        <div className="continue-badges">
          {item.language && (
            <span className="badge">{getLanguageLabel(item.language)}</span>
          )}
          {item.cefrLevel && (
            <span className="badge">{getCefrLabel(item.cefrLevel)}</span>
          )}
        </div>
      </div>

      {item.goals && <p className="path-card-text">{item.goals}</p>}

      {splitVocabulary(item.vocabulary).length > 0 && (
        <div className="vocabulary-chip-row">
          {splitVocabulary(item.vocabulary).map((word) => (
            <span key={word} className="vocabulary-chip">
              {word}
            </span>
          ))}
        </div>
      )}

      <div className="path-status-row">
        <span className={`path-status-badge ${statusClass}`}>{statusLabel}</span>
      </div>

      {showActions && renderPracticeButtons(item)}
      {extraAction}
    </article>
  );

  const renderActiveSessionCard = (session) => (
    <article key={session.sessionId} className="section-card session-history-card active-session-card">
      <div className="session-card-top">
        <div className="session-card-copy">
          <p className="continue-label">In progress</p>
          <h3 className="session-title">{session.scenarioTitle}</h3>
          <p className="session-meta">
            Started {session.startedAt ? new Date(session.startedAt).toLocaleDateString() : "Unknown date"}
          </p>
        </div>
      </div>

      <div className="session-card-footer">
        <span className="status-chip warning">Active</span>
        <button
          type="button"
          className="session-review-link"
          onClick={() => navigate(`/practice/${session.sessionId}`)}
        >
          Continue Practice
        </button>
      </div>
    </article>
  );

  const renderCompletedSessionCard = (session) => (
    <article key={session.sessionId} className="section-card session-history-card">
      <div className="session-card-top">
        <div className="session-card-copy">
          <p className="continue-label">Completed</p>
          <h3 className="session-title">{session.scenarioTitle}</h3>
          <p className="session-meta">
            Finished {session.endedAt ? new Date(session.endedAt).toLocaleDateString() : "Unknown date"}
          </p>
        </div>
      </div>

      <div className="session-card-footer">
        <span className="status-chip success">
          Score {getScoreLabel(session.overallScore)}
        </span>
        <button
          type="button"
          className="session-review-link"
          onClick={() => navigate(`/sessions/${session.sessionId}`)}
        >
          View Results
        </button>
      </div>
    </article>
  );

  return (
    <LearnerLayout
      headerTitle="Learn"
      headerSubtitle="Stay consistent and keep progressing"
    >
      <div className="learner-page-stack">
        {isLoading && <LoadingCard text="Loading your learning path..." />}

        <MessageBanner type="error" text={error} />
        <MessageBanner type="success" text={successMessage} />
        <MessageBanner type="error" text={errorMessage} />

        {!isLoading && !error && (
          <>
            <section className="learner-welcome-panel">
              <div className="learner-welcome-copy">
                <p className="eyebrow">Learner dashboard</p>
                <h2>Welcome back, {learnerName}</h2>
                <p>
                  Practice real conversations, review useful phrases, and keep
                  your speaking habit moving.
                </p>
                <div className="continue-badges">
                  {profile?.targetLearningLanguage && (
                    <span className="badge">
                      {getLanguageLabel(profile.targetLearningLanguage)}
                    </span>
                  )}
                  {profile?.cefrSelfAssessment && (
                    <span className="badge">
                      {getCefrLabel(profile.cefrSelfAssessment)}
                    </span>
                  )}
                  <span className="status-chip info">Lina Practice</span>
                </div>
              </div>

              <div className="home-dashboard-cards">
                <article className="dashboard-mini-card accent-primary">
                  <span className="dashboard-mini-icon">🎯</span>
                  <p>Today&apos;s Goal</p>
                  <strong>{currentScenario ? "Complete one real conversation" : "Choose a scenario"}</strong>
                </article>

                <article className="dashboard-mini-card accent-success">
                  <span className="dashboard-mini-icon">🧠</span>
                  <p>Review Vocabulary</p>
                  <strong>{reviewCardLabel}</strong>
                </article>

                <article className="dashboard-mini-card accent-info">
                  <span className="dashboard-mini-icon">📈</span>
                  <p>Progress This Week</p>
                  <strong>{weeklyLabel}</strong>
                </article>
              </div>
            </section>

            <section className="section-card home-progress-panel">
              <div className="home-progress-copy">
                <p className="eyebrow">Continue Lina Practice</p>
                <h2>
                  {currentScenario
                    ? currentScenario.title
                    : "Your learning path is ready"}
                </h2>
                <p>
                  Short, focused roleplays help you build confidence for real
                  conversations.
                </p>
              </div>

              <div>
                <div className="home-progress-meter">
                  <span style={{ width: `${progressPercent}%` }} />
                </div>
                <div className="home-progress-detail">
                  <span>{progressPercent}% complete</span>
                  <span>
                    {completedCount}/{dailyPathItems.length || 0} lessons today
                  </span>
                </div>
              </div>
            </section>

            <section>
              <SectionHeader
                title="Continue Practice"
                subtitle="Latest active conversations ready to resume."
              />
              {activeVisibleSessions.length > 0 ? (
                <div className="session-history-list">
                  {activeVisibleSessions.map(renderActiveSessionCard)}
                </div>
              ) : (
                <EmptyStateCard text="No active sessions right now." />
              )}
            </section>

            <section
              className="section-card ai-scenario-card"
              onKeyDown={handleScenarioGenerateKeyDown}
            >
              <div className="home-progress-copy">
                <p className="eyebrow">Create your own practice</p>
                <h2>Generate a new scenario</h2>
                <p>
                  {canGenerateAiScenario
                    ? "Describe a real-life situation and Lina Coach will create a short roleplay."
                    : "You have 7 active custom scenarios. Complete one before creating a new custom scenario."}
                </p>
              </div>

              <div className="custom-scenario-unlock">
                <span>
                  Custom scenario slots: {activeCustomScenarioCount} / {MAX_ACTIVE_CUSTOM_SCENARIO_SESSIONS}
                </span>
                {canGenerateAiScenario && <strong>You can create a custom practice scenario.</strong>}
                <div className="home-progress-meter">
                  <span
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (activeCustomScenarioCount /
                            MAX_ACTIVE_CUSTOM_SCENARIO_SESSIONS) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="operator-form-grid ai-scenario-form-grid">
                <div className="form-group">
                  <label htmlFor="ai-target-language">Target language</label>
                  <select
                    id="ai-target-language"
                    className="input"
                    value={aiScenarioForm.targetLanguage}
                    onChange={(e) =>
                      handleAiScenarioChange("targetLanguage", e.target.value)
                    }
                  >
                    <option value="English">English</option>
                    <option value="French">French</option>
                    <option value="Arabic">Arabic</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ai-level">Level</label>
                  <select
                    id="ai-level"
                    className="input"
                    value={aiScenarioForm.level}
                    onChange={(e) =>
                      handleAiScenarioChange("level", e.target.value)
                    }
                  >
                    <option value="A1">A1</option>
                    <option value="A2">A2</option>
                    <option value="B1">B1</option>
                    <option value="B2">B2</option>
                    <option value="C1">C1</option>
                    <option value="C2">C2</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ai-topic">Topic</label>
                  <input
                    id="ai-topic"
                    className="input"
                    placeholder="At the pharmacy"
                    value={aiScenarioForm.topic}
                    onChange={(e) =>
                      handleAiScenarioChange("topic", e.target.value)
                    }
                  />
                </div>
              </div>

              <div className="form-group ai-scenario-goal-field">
                <label htmlFor="ai-goal">Goal</label>
                <textarea
                  id="ai-goal"
                  className="input"
                  rows="3"
                  placeholder="Ask for medicine for a headache"
                  value={aiScenarioForm.goal}
                  onChange={(e) => handleAiScenarioChange("goal", e.target.value)}
                />
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={handleGenerateAiScenario}
                disabled={
                  isGeneratingScenario ||
                  !aiScenarioForm.topic.trim() ||
                  !canGenerateAiScenario
                }
              >
                {isGeneratingScenario ? "Generating..." : "Generate Practice Scenario"}
              </button>
            </section>

            <div className="home-layout-grid">
              <div className="home-main-column">
                <section>
                  <SectionHeader
                    title="Available Lessons"
                    subtitle="Your starter scenarios match your target language and level."
                  />

                  {defaultPathItems.length === 0 ? (
                    <EmptyStateCard text="No basic scenarios available yet." />
                  ) : availableLessonItems.length === 0 ? (
                    <EmptyStateCard text="No available lessons right now." />
                  ) : (
                    <div className="path-list">
                      {availableLessonItems.map((item) => {
                        const isCurrent =
                          currentScenario?.scenarioKey === item.scenarioKey;
                        const statusLabel = "Available";
                        const statusClass = "current";

                        return (
                          <div key={item.scenarioKey} className="path-item-row">
                            <div className="path-node-column">
                              <div className="path-node current">
                                {item.order}
                              </div>

                              <div className="path-line" />
                            </div>

                            {renderScenarioCard(item, {
                              statusLabel,
                              statusClass,
                              cardClass: isCurrent ? "featured" : "",
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section>
                  <SectionHeader
                    title="Completed Sessions"
                    subtitle="Latest finished result for each scenario."
                  />

                  {completedVisibleSessions.length === 0 ? (
                    <EmptyStateCard text="Completed sessions will appear here." />
                  ) : (
                    <div className="session-history-list">
                      {completedVisibleSessions.map(renderCompletedSessionCard)}
                    </div>
                  )}
                </section>
              </div>

              <aside className="home-side-column">
                <div className="home-stats-grid">
                  <div className="section-card home-stat-card stat-completed">
                    <div className="home-stat-icon">ST</div>
                    <div className="home-stat-value">{weeklyCompletedCount}</div>
                    <div className="home-stat-label">Completed this week</div>
                  </div>

                  <div className="section-card home-stat-card stat-progress">
                    <div className="home-stat-icon">PR</div>
                    <div className="home-stat-value">
                      {completedCount}/{defaultPathItems.length}
                    </div>
                    <div className="home-stat-label">Path progress</div>
                  </div>

                  <div className="section-card home-stat-card stat-next">
                    <div className="home-stat-icon">NX</div>
                    <div className="home-stat-value">{remainingCount}</div>
                    <div className="home-stat-label">Lessons remaining</div>
                  </div>
                </div>

                <div className="section-card learning-focus-card">
                  <p className="continue-label">Learning focus</p>
                  <h3 className="path-card-title">Practice in context</h3>
                  <p className="path-card-text">
                    Each scenario builds speaking confidence through short,
                    guided conversation turns.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </LearnerLayout>
  );
}

export default HomePage;
