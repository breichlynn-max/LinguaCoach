// quick lil note: this web page owns one main screen, so most user actions start around here.
// Operator page for creating, updating, archiving, and AI-generating practice scenarios.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import OperatorLayout from "../../layouts/OperatorLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import EmptyStateCard from "../../components/common/EmptyStateCard";
import ConfirmModal from "../../components/common/ConfirmModal";

function ScenariosManagementPage() {
  const { sessionToken } = useAuth();
  const formRef = useRef(null);
  const titleInputRef = useRef(null);

  // API state and page feedback.
  const [scenarios, setScenarios] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [scenarioToArchive, setScenarioToArchive] = useState(null);
  const [editingScenarioId, setEditingScenarioId] = useState("");

  // Manual scenario form. These fields match the backend CreateScenarioRequest
  // and UpdateScenarioRequest DTOs.
  const [formData, setFormData] = useState({
    title: "",
    language: 1,
    cefrLevel: 1,
    goals: "",
    hints: "",
    vocabulary: "",
    instructions: "",
  });

  // AI generation form. The backend uses these values to ask Ollama for a draft scenario.
  const [aiFormData, setAiFormData] = useState({
    topic: "",
    goal: "",
    language: 1,
    cefrLevel: 1,
  });

  // Load all scenarios so the page can split them into active and archived sections.
  const loadScenarios = useCallback(async () => {
    if (!sessionToken) {
      setError("No session token found.");
      setIsLoading(false);
      return;
    }

    try {
      setError("");
      setIsLoading(true);

      const response = await api.post("/scenarios/list", {
        sessionToken,
      });

      setScenarios(response.data);
    } catch (err) {
      setError(err.response?.data || "Failed to load scenarios.");
    } finally {
      setIsLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    loadScenarios();
  }, [loadScenarios]);

  const activeScenarios = useMemo(
    () => scenarios.filter((scenario) => !scenario.isArchived),
    [scenarios]
  );

  const archivedScenarios = useMemo(
    () => scenarios.filter((scenario) => scenario.isArchived),
    [scenarios]
  );

  // Form helpers keep text/select updates and Enter-key behavior consistent.
  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleAiChange = (field, value) => {
    setAiFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleScenarioFormKeyDown = (event) => {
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

  const resetManualForm = () => {
    setEditingScenarioId("");
    setFormData({
      title: "",
      language: 1,
      cefrLevel: 1,
      goals: "",
      hints: "",
      vocabulary: "",
      instructions: "",
    });
  };

  // Put the selected scenario back into the form so the operator can edit it.
  const handleEdit = (scenario) => {
    setError("");
    setSuccessMessage("");
    setEditingScenarioId(scenario.id);
    setFormData({
      title: scenario.title || "",
      language: scenario.language ?? 1,
      cefrLevel: scenario.cefrLevel ?? 1,
      goals: scenario.goals || "",
      hints: scenario.hints || "",
      vocabulary: scenario.vocabulary || "",
      instructions: scenario.instructions || "",
    });

    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      titleInputRef.current?.focus();
    }, 0);
  };

  // Save uses create when editingScenarioId is empty and update when it has a value.
  const handleSaveScenario = async () => {
    try {
      setError("");
      setSuccessMessage("");
      setIsSaving(true);

      const payload = {
        sessionToken,
        title: formData.title,
        language: formData.language,
        cefrLevel: formData.cefrLevel,
        goals: formData.goals,
        hints: formData.hints,
        vocabulary: formData.vocabulary,
        instructions: formData.instructions,
      };

      if (editingScenarioId) {
        await api.post("/admin/scenarios/update", {
          ...payload,
          scenarioId: editingScenarioId,
        });
      } else {
        await api.post("/admin/scenarios/create", payload);
      }

      setSuccessMessage(
        editingScenarioId
          ? "Scenario updated successfully."
          : "Scenario created successfully."
      );

      resetManualForm();
      await loadScenarios();
    } catch (err) {
      setError(err.response?.data || "Failed to save scenario.");
    } finally {
      setIsSaving(false);
    }
  };

  // Ask the backend AI service to generate a complete scenario from topic, goal,
  // language, and CEFR level, then refresh the list.
  const handleGenerateScenario = async () => {
    try {
      setError("");
      setSuccessMessage("");
      setIsGenerating(true);

      const response = await api.post("/ai/generate-and-save-scenario", {
        sessionToken,
        topic: aiFormData.topic,
        goal: aiFormData.goal,
        language: aiFormData.language,
        cefrLevel: aiFormData.cefrLevel,
      });

      setSuccessMessage(
        response.data?.message || "AI scenario generated and saved successfully."
      );
      setAiFormData({
        topic: "",
        goal: "",
        language: 1,
        cefrLevel: 1,
      });

      await loadScenarios();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data ||
          "Failed to generate scenario."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Archiving hides a scenario from normal learner selection without deleting history.
  const handleArchive = async () => {
    if (!scenarioToArchive) {
      return;
    }

    try {
      setError("");
      setSuccessMessage("");

      await api.post("/admin/scenarios/archive", {
        sessionToken,
        scenarioId: scenarioToArchive.id,
      });

      setSuccessMessage("Scenario archived successfully.");
      setScenarioToArchive(null);
      await loadScenarios();
    } catch (err) {
      setError(err.response?.data || "Failed to archive scenario.");
    }
  };

  const handleRestore = async (scenario) => {
    try {
      setError("");
      setSuccessMessage("");

      await api.post("/admin/scenarios/restore", {
        sessionToken,
        scenarioId: scenario.id,
      });

      setSuccessMessage("Scenario restored successfully.");
      await loadScenarios();
    } catch (err) {
      setError(err.response?.data || "Failed to restore scenario.");
    }
  };

  return (
    <OperatorLayout
      pageTitle="Scenarios Management"
      pageSubtitle="Create and manage practice scenarios"
    >
      <MessageBanner type="error" text={error} />
      <MessageBanner type="success" text={successMessage} />

      <div
        ref={formRef}
        className="section-card"
        style={{ marginBottom: "24px" }}
        onKeyDown={handleScenarioFormKeyDown}
      >
        <h2 style={{ marginTop: 0 }}>
          {editingScenarioId ? "Update Scenario" : "Create New Scenario"}
        </h2>
        {editingScenarioId && (
          <p className="operator-table-subtext" style={{ marginBottom: "16px" }}>
            Editing Scenario: <strong>{formData.title}</strong>
          </p>
        )}

        <div className="operator-form-grid">
          <input
            ref={titleInputRef}
            className="input"
            placeholder="Scenario Title"
            value={formData.title}
            onChange={(e) => handleChange("title", e.target.value)}
          />

          <select
            className="input"
            value={formData.language}
            onChange={(e) => handleChange("language", Number(e.target.value))}
          >
            <option value={1}>English</option>
            <option value={2}>French</option>
            <option value={3}>Arabic</option>
          </select>

          <select
            className="input"
            value={formData.cefrLevel}
            onChange={(e) => handleChange("cefrLevel", Number(e.target.value))}
          >
            <option value={1}>A1</option>
            <option value={2}>A2</option>
            <option value={3}>B1</option>
            <option value={4}>B2</option>
            <option value={5}>C1</option>
            <option value={6}>C2</option>
          </select>
        </div>

        <div style={{ marginTop: "14px" }}>
          <textarea
            className="input"
            placeholder="Goals"
            value={formData.goals}
            onChange={(e) => handleChange("goals", e.target.value)}
            rows="3"
          />
        </div>

        <div style={{ marginTop: "14px" }}>
          <textarea
            className="input"
            placeholder="Hints"
            value={formData.hints}
            onChange={(e) => handleChange("hints", e.target.value)}
            rows="3"
          />
        </div>

        <div style={{ marginTop: "14px" }}>
          <textarea
            className="input"
            placeholder="Vocabulary"
            value={formData.vocabulary}
            onChange={(e) => handleChange("vocabulary", e.target.value)}
            rows="3"
          />
        </div>

        <div style={{ marginTop: "14px", marginBottom: "16px" }}>
          <textarea
            className="input"
            placeholder="Instructions"
            value={formData.instructions}
            onChange={(e) => handleChange("instructions", e.target.value)}
            rows="3"
          />
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={handleSaveScenario}
          disabled={isSaving}
        >
          {isSaving
            ? "Saving..."
            : editingScenarioId
              ? "Update Scenario"
              : "Create Scenario"}
        </button>

        {editingScenarioId && (
          <button
            type="button"
            className="btn-secondary"
            onClick={resetManualForm}
            style={{ marginLeft: "12px" }}
            disabled={isSaving}
          >
            Cancel Edit
          </button>
        )}
      </div>

      <div
        className="section-card"
        style={{ marginBottom: "24px" }}
        onKeyDown={handleScenarioFormKeyDown}
      >
        <h2 style={{ marginTop: 0 }}>Generate Scenario with AI</h2>

        <div className="operator-form-grid">
          <input
            className="input"
            placeholder="Topic"
            value={aiFormData.topic}
            onChange={(e) => handleAiChange("topic", e.target.value)}
          />

          <select
            className="input"
            value={aiFormData.language}
            onChange={(e) => handleAiChange("language", Number(e.target.value))}
          >
            <option value={1}>English</option>
            <option value={2}>French</option>
            <option value={3}>Arabic</option>
          </select>

          <select
            className="input"
            value={aiFormData.cefrLevel}
            onChange={(e) => handleAiChange("cefrLevel", Number(e.target.value))}
          >
            <option value={1}>A1</option>
            <option value={2}>A2</option>
            <option value={3}>B1</option>
            <option value={4}>B2</option>
            <option value={5}>C1</option>
            <option value={6}>C2</option>
          </select>
        </div>

        <div style={{ marginTop: "14px", marginBottom: "16px" }}>
          <textarea
            className="input"
            placeholder="Goal"
            value={aiFormData.goal}
            onChange={(e) => handleAiChange("goal", e.target.value)}
            rows="3"
          />
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={handleGenerateScenario}
          disabled={isGenerating || !aiFormData.topic.trim()}
        >
          {isGenerating ? "Generating..." : "Generate and Save"}
        </button>
      </div>

      <div className="section-card">
        <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Active Scenarios</h2>

        {isLoading ? (
          <LoadingCard text="Loading scenarios..." />
        ) : activeScenarios.length === 0 ? (
          <EmptyStateCard text="No active scenarios found." />
        ) : (
          activeScenarios.map((scenario) => (
            <div key={scenario.id} className="scenario-admin-row">
              <div>
                <h3 style={{ marginBottom: "6px" }}>{scenario.title}</h3>
                <p style={{ margin: 0, color: "var(--color-text-soft)" }}>
                  {scenario.goals}
                </p>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  className="btn-secondary"
                  onClick={() => handleEdit(scenario)}
                  style={{ width: "auto" }}
                >
                  Edit
                </button>

                <button
                  className="btn-danger-outline"
                  onClick={() => setScenarioToArchive(scenario)}
                  style={{ width: "auto" }}
                >
                  Archive
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="section-card" style={{ marginTop: "24px" }}>
        <h2 style={{ marginTop: 0, marginBottom: "16px" }}>Archived Scenarios</h2>

        {isLoading ? (
          <LoadingCard text="Loading archived scenarios..." />
        ) : archivedScenarios.length === 0 ? (
          <EmptyStateCard text="No archived scenarios yet." />
        ) : (
          archivedScenarios.map((scenario) => (
            <div key={scenario.id} className="scenario-admin-row">
              <div>
                <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                  <h3 style={{ margin: 0 }}>{scenario.title}</h3>
                  <span className="operator-status-badge progress">Archived</span>
                </div>
                <p style={{ margin: "6px 0 0 0", color: "var(--color-text-soft)" }}>
                  {scenario.goals}
                </p>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <button
                  className="btn-secondary"
                  onClick={() => handleRestore(scenario)}
                  style={{ width: "auto" }}
                >
                  Restore
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        isOpen={!!scenarioToArchive}
        title="Archive Scenario"
        text={
          scenarioToArchive
            ? `Are you sure you want to archive "${scenarioToArchive.title}"? This will remove it from the active scenarios list.`
            : ""
        }
        confirmText="Confirm Archive"
        cancelText="Cancel"
        onConfirm={handleArchive}
        onCancel={() => setScenarioToArchive(null)}
      />
    </OperatorLayout>
  );
}

export default ScenariosManagementPage;
