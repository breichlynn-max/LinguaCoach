// quick lil note: this web page owns one main screen, so most user actions start around here.
// Learner profile page; lets the learner update display name, languages, CEFR level, and consents.
import { useEffect, useState } from "react";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import LoadingCard from "../../components/common/LoadingCard";
import MessageBanner from "../../components/common/MessageBanner";

function ProfilePage() {
  const { sessionToken, logout, updateCurrentUserProfile } = useAuth();

  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState({
    fullName: "",
    preferredInterfaceLanguage: 1,
    targetLearningLanguage: 1,
    cefrSelfAssessment: 1,
    analyticsConsent: true,
    audioRetentionConsent: true,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const getLanguageLabel = (value) => {
    switch (value) {
      case 1:
        return "English";
      case 2:
        return "French";
      case 3:
        return "Arabic";
      default:
        return "Unknown";
    }
  };

  const getCefrLabel = (value) => {
    switch (value) {
      case 1:
        return "A1";
      case 2:
        return "A2";
      case 3:
        return "B1";
      case 4:
        return "B2";
      case 5:
        return "C1";
      case 6:
        return "C2";
      default:
        return "Unknown";
    }
  };

  const getInitials = (name) => {
    const source = name || profile?.username || "LC";
    const initials = source
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("");

    return initials || "LC";
  };

  useEffect(() => {
    const loadProfile = async () => {
      if (!sessionToken) {
        setError("No session token found.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const response = await api.post("/learners/profile", {
          sessionToken,
        });

        setProfile(response.data);
        updateCurrentUserProfile(response.data);
        setFormData({
          fullName: response.data.fullName || "",
          preferredInterfaceLanguage:
            response.data.preferredInterfaceLanguage ?? 1,
          targetLearningLanguage: response.data.targetLearningLanguage ?? 1,
          cefrSelfAssessment: response.data.cefrSelfAssessment ?? 1,
          analyticsConsent: response.data.analyticsConsent ?? true,
          audioRetentionConsent: response.data.audioRetentionConsent ?? true,
        });
      } catch (err) {
        setError(err.response?.data || "Failed to load profile.");
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [sessionToken, updateCurrentUserProfile]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async () => {
    try {
      setError("");
      setSuccessMessage("");
      setIsSaving(true);

      const response = await api.post("/learners/update-profile", {
        sessionToken,
        fullName: formData.fullName,
        preferredInterfaceLanguage: formData.preferredInterfaceLanguage,
        targetLearningLanguage: formData.targetLearningLanguage,
        cefrSelfAssessment: formData.cefrSelfAssessment,
        analyticsConsent: formData.analyticsConsent,
        audioRetentionConsent: formData.audioRetentionConsent,
      });

      setProfile(response.data);
      updateCurrentUserProfile(response.data);
      setSuccessMessage("Profile updated successfully.");
    } catch (err) {
      setError(err.response?.data || "Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    window.location.href = "/";
  };

  return (
    <LearnerLayout
      headerTitle="Profile"
      headerSubtitle="Manage your account settings"
    >
      <div className="learner-page-stack">
        {isLoading && <LoadingCard text="Loading profile..." />}

        <MessageBanner type="error" text={error} />
        <MessageBanner type="success" text={successMessage} />

        {!isLoading && profile && (
          <div className="profile-grid">
            <aside className="home-side-column">
              <section className="section-card profile-hero-card">
                <div className="profile-avatar">
                  {getInitials(formData.fullName)}
                </div>
                <div>
                  <p className="continue-label">Learner account</p>
                  <h2>{formData.fullName || profile.username}</h2>
                  <p>{profile.email}</p>
                  <div className="profile-hero-tags">
                    <span>{getLanguageLabel(formData.targetLearningLanguage)}</span>
                    <span>{getCefrLabel(formData.cefrSelfAssessment)}</span>
                  </div>
                </div>
              </section>

              <section className="profile-summary-grid">
                <div className="profile-summary-card">
                  <span className="profile-summary-icon">LV</span>
                  <span>Level</span>
                  <strong>{getCefrLabel(formData.cefrSelfAssessment)}</strong>
                </div>
                <div className="profile-summary-card">
                  <span className="profile-summary-icon">TG</span>
                  <span>Target</span>
                  <strong>
                    {getLanguageLabel(formData.targetLearningLanguage)}
                  </strong>
                </div>
                <div className="profile-summary-card">
                  <span className="profile-summary-icon">AN</span>
                  <span>Analytics</span>
                  <strong>{formData.analyticsConsent ? "On" : "Off"}</strong>
                </div>
              </section>
            </aside>

            <section className="home-main-column">
              <div className="section-card profile-section-card">
                <div className="profile-section-heading">
                  <p className="continue-label">Account Information</p>
                  <h2>Identity</h2>
                  <p>Your public learner details and sign-in information.</p>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="full-name">Full Name</label>
                    <input
                      id="full-name"
                      className="input"
                      value={formData.fullName}
                      onChange={(e) => handleChange("fullName", e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="username">Username</label>
                    <input
                      id="username"
                      className="input"
                      value={profile.username || ""}
                      disabled
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="email">Email</label>
                    <input
                      id="email"
                      className="input"
                      value={profile.email || ""}
                      disabled
                    />
                  </div>
                </div>
              </div>

              <div className="section-card profile-section-card">
                <div className="profile-section-heading">
                  <p className="continue-label">Preferences</p>
                  <h2>Learning setup</h2>
                  <p>Choose the language context and level used across practice.</p>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="interface-language">
                      Preferred Interface Language
                    </label>
                    <select
                      id="interface-language"
                      className="input"
                      value={formData.preferredInterfaceLanguage}
                      onChange={(e) =>
                        handleChange(
                          "preferredInterfaceLanguage",
                          Number(e.target.value)
                        )
                      }
                    >
                      <option value={1}>English</option>
                      <option value={2}>French</option>
                      <option value={3}>Arabic</option>
                    </select>
                    {Number(formData.preferredInterfaceLanguage) === 3 && (
                      <p className="preference-note">
                        Interface preference saved. Full interface translation can be expanded in future versions.
                      </p>
                    )}
                  </div>

                  <div className="form-group">
                    <label htmlFor="target-language">
                      Target Learning Language
                    </label>
                    <select
                      id="target-language"
                      className="input"
                      value={formData.targetLearningLanguage}
                      onChange={(e) =>
                        handleChange(
                          "targetLearningLanguage",
                          Number(e.target.value)
                        )
                      }
                    >
                      <option value={1}>English</option>
                      <option value={2}>French</option>
                      <option value={3}>Arabic</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="cefr">CEFR Self-Assessment</label>
                    <select
                      id="cefr"
                      className="input"
                      value={formData.cefrSelfAssessment}
                      onChange={(e) =>
                        handleChange(
                          "cefrSelfAssessment",
                          Number(e.target.value)
                        )
                      }
                    >
                      <option value={1}>A1</option>
                      <option value={2}>A2</option>
                      <option value={3}>B1</option>
                      <option value={4}>B2</option>
                      <option value={5}>C1</option>
                      <option value={6}>C2</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="section-card profile-section-card">
                <div className="profile-section-heading">
                  <p className="continue-label">Privacy</p>
                  <h2>Consents</h2>
                  <p>Control optional data preferences for learning insights.</p>
                </div>

                <label className="checkbox-card">
                  <input
                    type="checkbox"
                    checked={formData.analyticsConsent}
                    onChange={(e) =>
                      handleChange("analyticsConsent", e.target.checked)
                    }
                  />
                  <span>Analytics Consent</span>
                </label>

                <label className="checkbox-card">
                  <input
                    type="checkbox"
                    checked={formData.audioRetentionConsent}
                    onChange={(e) =>
                      handleChange("audioRetentionConsent", e.target.checked)
                    }
                  />
                  <span>Audio Retention Consent</span>
                </label>
              </div>

              <div className="profile-actions">
                <button
                  className="btn-primary"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>

                <button className="btn-secondary" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </LearnerLayout>
  );
}

export default ProfilePage;
