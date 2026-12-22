// quick lil note: this web page owns one main screen, so most user actions start around here.
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import { getLanguageLabel, getCefrLabel } from "../../utils/labels";

// Voice helpers.
// getSpeechRecognition = converts learner voice to text.
// speakText = reads Lina's reply out loud.
// stopSpeaking = stops the browser voice.
import { getSpeechRecognition, speakText, stopSpeaking } from "../../utils/voice";

// This helper converts language enum values into browser voice codes.
// Example: 2 = French = fr-FR.
import { getVoiceLanguageCode } from "../../utils/languageVoiceMap";

const AI_UNAVAILABLE_MESSAGE =
  "Lina Coach is unavailable. Please make sure the local practice service and backend are running.";

const FRIENDLY_TURN_MESSAGES = [
  "Nice! Lina Coach replied.",
  "Great turn - keep going.",
  "Good job. What will you say next?",
];

// Pick a random encouraging message after a successful learner turn.
const getFriendlyTurnMessage = () => {
  const index = Math.floor(Math.random() * FRIENDLY_TURN_MESSAGES.length);
  return FRIENDLY_TURN_MESSAGES[index];
};

// Normalize backend error responses so the UI can always show readable feedback.
const getApiErrorMessage = (err, fallback) => {
  const data = err.response?.data;

  if (typeof data === "string") {
    return data;
  }

  return data?.message || fallback;
};

// The backend evolved during development, so these helpers support both
// current and older response field names.
const resolveScenarioId = (details) => {
  return details?.scenarioId || details?.scenarioID || details?.scenario?.id || "";
};

const resolveScenarioLanguage = (details) => {
  return (
    details?.language ||
    details?.scenarioLanguage ||
    details?.targetLanguage ||
    details?.scenario?.language ||
    "French"
  );
};

const splitVocabulary = (value) => {
  if (!value) {
    return [];
  }

  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8);
};

function PracticePage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const auth = useAuth();
  const { sessionToken, updateCurrentUserProfile } = auth;

  // API state for the active practice session.
  const [sessionDetails, setSessionDetails] = useState(null);
  const [scenarioContext, setScenarioContext] = useState(null);
  const [learnerProfile, setLearnerProfile] = useState(null);
  const [transcript, setTranscript] = useState([]);
  const [learnerText, setLearnerText] = useState("");

  // This stores the latest Lina reply so we can replay it with voice.
  const [aiReply, setAiReply] = useState("");
  const [latestCorrection, setLatestCorrection] = useState(null);

  // This tells the UI if the microphone is currently listening.
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const operationRef = useRef(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Load session details, transcript, scenario context, and learner profile
  // before the learner starts sending new practice turns.
  useEffect(() => {
    const loadPracticeData = async () => {
      if (!sessionToken || !sessionId) {
        setError("Missing session information.");
        setIsLoading(false);
        return;
      }

      try {
        setError("");
        setIsLoading(true);

        const [detailsResponse, transcriptResponse] = await Promise.all([
          api.post("/practice/details", {
            sessionToken,
            sessionId,
          }),
          api.post("/practice/transcript", {
            sessionToken,
            sessionId,
          }),
        ]);

        const details = detailsResponse.data;
        const transcriptItems = Array.isArray(transcriptResponse.data)
          ? transcriptResponse.data
          : [];
        const latestCoachTurn = [...transcriptItems]
          .reverse()
          .find((item) => item.speaker?.toLowerCase() !== "learner");

        setSessionDetails(details);
        setTranscript(transcriptItems);
        setAiReply(latestCoachTurn?.text || "");
        setLatestCorrection(null);

        if (!resolveScenarioId(details)) {
          setError(
            "Practice session details are missing a scenario ID. Please restart this practice session."
          );
        }

        try {
          const scenariosResponse = await api.post("/scenarios/list", {
            sessionToken,
          });
          const scenarioId = resolveScenarioId(details);
          const matchingScenario = Array.isArray(scenariosResponse.data)
            ? scenariosResponse.data.find((scenario) => scenario.id === scenarioId)
            : null;

          setScenarioContext(matchingScenario || null);
        } catch {
          setScenarioContext(null);
        }

        try {
          const profileResponse = await api.post("/learners/profile", {
            sessionToken,
          });

          setLearnerProfile(profileResponse.data);
          updateCurrentUserProfile(profileResponse.data);
        } catch {
          setLearnerProfile(null);
        }
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to load practice session."));
      } finally {
        setIsLoading(false);
      }
    };

    loadPracticeData();
  }, [sessionId, sessionToken, updateCurrentUserProfile]);

  // Cleanup: stop speech recognition when the learner leaves the practice page.
  useEffect(() => {
    return () => {
      const recognition = recognitionRef.current;

      if (!recognition) {
        return;
      }

      recognitionRef.current = null;
      recognition.onend = null;

      try {
        recognition.stop();
      } catch {
        try {
          recognition.abort?.();
        } catch {
          // The browser may already have ended the recognition session.
        }
      }
    };
  }, []);

  // This helper safely finds the scenario ID from the session details.
  // Different backends sometimes return it as scenarioId or scenarioID.
  const getScenarioId = () => {
    return resolveScenarioId(sessionDetails);
  };

  // This helper safely finds the scenario language.
  // If the backend does not return it yet, we use French as a safe demo fallback.
  const getScenarioLanguage = () => {
    return resolveScenarioLanguage(sessionDetails);
  };

  // Stop microphone capture safely even if the browser already ended it.
  const stopVoiceRecognition = () => {
    const recognition = recognitionRef.current;

    if (!recognition) {
      setIsListening(false);
      return;
    }

    try {
      recognition.stop();
    } catch {
      try {
        recognition.abort?.();
      } catch {
        // The browser may already have ended the recognition session.
      }
      recognitionRef.current = null;
    }

    setIsListening(false);
  };

  // This reloads the transcript after learner and Lina turns are saved.
  const reloadTranscript = async () => {
    const transcriptResponse = await api.post("/practice/transcript", {
      sessionToken,
      sessionId,
    });

    const transcriptItems = Array.isArray(transcriptResponse.data)
      ? transcriptResponse.data
      : [];
    const latestCoachTurn = [...transcriptItems]
      .reverse()
      .find((item) => item.speaker?.toLowerCase() !== "learner");

    setTranscript(transcriptItems);
    setAiReply(latestCoachTurn?.text || "");
  };

  // This toggles the microphone and converts speech to text.
  const handleToggleVoiceInput = () => {
    if (isListening) {
      stopVoiceRecognition();
      return;
    }

    const recognition = getSpeechRecognition();

    if (!recognition) {
      setError("Speech recognition is not supported in this browser. Please use Chrome.");
      return;
    }

    const languageCode = getVoiceLanguageCode(getScenarioLanguage());

    recognition.lang = languageCode;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) {
        return;
      }

      setError("");
      setSuccessMessage("");
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) {
        return;
      }

      const spokenText = event.results[0][0].transcript;

      setLearnerText(spokenText);
      setSuccessMessage("Voice captured successfully. You can edit it before sending.");
    };

    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) {
        return;
      }

      if (event?.error !== "aborted") {
        setError("Voice recognition failed. Please try again.");
      }

      setIsListening(false);
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }

      setIsListening(false);
    };

    try {
      setError("");
      setSuccessMessage("");
      setIsListening(true);
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setError("Voice recognition failed. Please try again.");
    }
  };

  // This reads the latest Lina reply out loud.
  const handlePlayAiReply = () => {
    if (!aiReply.trim()) {
      return;
    }

    const languageCode = getVoiceLanguageCode(getScenarioLanguage());

    speakText(aiReply, languageCode);
  };

  // This saves the learner turn immediately, asks the AI, saves Lina's reply,
  // then reloads the real transcript and profile/SRS data.
  const handleSubmitTurn = async () => {
    if (isSubmitting || isCompleting || operationRef.current) {
      return;
    }

    const cleanLearnerText = learnerText.trim();

    if (!cleanLearnerText) {
      setError("Please type or speak something before sending.");
      return;
    }

    const scenarioId = getScenarioId();

    if (!scenarioId) {
      setError("Scenario ID is missing from session details. Backend practice/details must return scenarioId.");
      return;
    }

    const tempIdBase = Date.now();
    const tempLearnerId = `temp-learner-${tempIdBase}`;
    const tempThinkingId = `temp-ai-thinking-${tempIdBase}`;
    let learnerTurnSaved = false;
    operationRef.current = true;

    try {
      setError("");
      setSuccessMessage("");
      setIsSubmitting(true);
      setLearnerText("");
      setLatestCorrection(null);

      setTranscript((currentTranscript) => [
        ...currentTranscript,
        {
          utteranceId: tempLearnerId,
          speaker: "learner",
          text: cleanLearnerText,
          isTemporary: true,
        },
        {
          utteranceId: tempThinkingId,
          speaker: "coach",
          text: "Lina is thinking...",
          isThinking: true,
        },
      ]);

      // 1. Save learner message in the transcript.
      const learnerTurnResponse = await api.post("/Practice/submit-turn", {
        sessionToken: sessionToken,
        sessionId: sessionId,
        speaker: "learner",
        text: cleanLearnerText,
      });
      learnerTurnSaved = true;

      // 2. Ask backend practice endpoint for the roleplay reply.
      let cleanAiReply = "";

      try {
        const aiResponse = await api.post("/ai/practice-reply", {
          sessionToken: sessionToken,
          scenarioId: scenarioId,
          practiceSessionId: sessionId,
          learnerUtteranceId: learnerTurnResponse.data?.utteranceId,
          learnerMessage: cleanLearnerText,
        });

        cleanAiReply = (aiResponse.data?.aiReply || "").trim();

        if (!cleanAiReply) {
          throw new Error("Lina returned an empty reply.");
        }

        const correctedText = (aiResponse.data?.correctedLearnerText || "").trim();
        const correctionNote = (aiResponse.data?.correctionNote || "").trim();

        if (!aiResponse.data?.isLanguageWarning && (correctedText || correctionNote)) {
          setLatestCorrection({
            originalText: cleanLearnerText,
            correctedText,
            note: correctionNote,
            correctionType: aiResponse.data?.correctionType || "none",
            reviewCardCreated: Boolean(
              aiResponse.data?.reviewCardCreated || aiResponse.data?.reviewCardAdded
            ),
          });
        } else {
          setLatestCorrection(null);
        }
      } catch {
        setError(AI_UNAVAILABLE_MESSAGE);

        try {
          await reloadTranscript();
        } catch {
          setTranscript((currentTranscript) =>
            currentTranscript.filter((item) => item.utteranceId !== tempThinkingId)
          );
        }

        return;
      }

      setAiReply(cleanAiReply);

      // 3. Save AI reply as a coach turn in the transcript.
      await api.post("/Practice/submit-turn", {
        sessionToken: sessionToken,
        sessionId: sessionId,
        speaker: "coach",
        text: cleanAiReply,
      });

      // 4. Reload transcript so both turns appear.
      await reloadTranscript();

      setSuccessMessage(getFriendlyTurnMessage());
    } catch (err) {
      if (learnerTurnSaved) {
        try {
          await reloadTranscript();
        } catch {
          setTranscript((currentTranscript) =>
            currentTranscript.filter((item) => item.utteranceId !== tempThinkingId)
          );
        }
      } else {
        setLearnerText((draft) => draft || cleanLearnerText);
        setTranscript((currentTranscript) =>
          currentTranscript.filter(
            (item) =>
              item.utteranceId !== tempLearnerId &&
              item.utteranceId !== tempThinkingId
          )
        );
      }

      setError(getApiErrorMessage(err, "Failed to submit turn. Please try again."));
    } finally {
      setIsSubmitting(false);
      operationRef.current = false;
    }
  };

  const handleLearnerTextKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();

      if (!isSubmitting && learnerText.trim()) {
        handleSubmitTurn();
      }
    }
  };

  // Complete the practice session and return to the learner home dashboard.
  const handleCompleteSession = async () => {
    if (operationRef.current) return;
    operationRef.current = true;
    setIsCompleting(true);
    try {
      setError("");
      setSuccessMessage("");

      stopSpeaking();

      await api.post("/practice/complete", {
        sessionToken,
        sessionId,
      });

      navigate(`/sessions/${sessionId}`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to complete session."));
    } finally {
      operationRef.current = false;
      setIsCompleting(false);
    }
  };

  const getSpeakerClass = (speaker) =>
    speaker?.toLowerCase() === "learner" ? "learner" : "coach";

  const getLearnerDisplayName = () => {
    return (
      auth?.user?.fullName?.trim() ||
      auth?.fullName?.trim() ||
      learnerProfile?.fullName?.trim() ||
      auth?.user?.username?.trim() ||
      auth?.username?.trim() ||
      learnerProfile?.username?.trim() ||
      "You"
    );
  };

  const getSpeakerLabel = (speaker) => {
    return getSpeakerClass(speaker) === "learner" ? getLearnerDisplayName() : "Lina Coach";
  };

  // eslint-disable-next-line no-unused-vars
  const getLearnerAvatarIconFromProfile = () => {
    // TODO: Replace this fallback when the learner profile API exposes a stable gender field.
    const gender = (
      learnerProfile?.gender ||
      auth?.user?.gender ||
      auth?.gender ||
      ""
    )
      .toString()
      .trim()
      .toLowerCase();

    if (gender === "female" || gender === "f") {
      return "👩";
    }

    if (gender === "male" || gender === "m") {
      return "👨";
    }

    return "🙂";
  };

  const getLearnerAvatarIcon = () => {
    const gender = (
      learnerProfile?.gender ||
      auth?.user?.gender ||
      auth?.gender ||
      ""
    )
      .toString()
      .trim()
      .toLowerCase();

    if (gender === "female" || gender === "f") {
      return String.fromCodePoint(0x1f469);
    }

    if (gender === "male" || gender === "m") {
      return String.fromCodePoint(0x1f468);
    }

    return String.fromCodePoint(0x1f642);
  };

  // eslint-disable-next-line no-unused-vars
  const getSpeakerIconFromProfile = (speaker) => {
    return getSpeakerClass(speaker) === "learner" ? getLearnerAvatarIcon() : "🤖";
  };

  const getSpeakerIcon = (speaker) => {
    return getSpeakerClass(speaker) === "learner"
      ? getLearnerAvatarIcon()
      : String.fromCodePoint(0x1f916);
  };

  const learnerTurns = transcript.filter(
    (item) => getSpeakerClass(item.speaker) === "learner"
  ).length;
  const scenarioGoal = scenarioContext?.goals || "";
  const displayScenarioGoal =
    scenarioGoal || "Complete the roleplay in the target language.";
  const scenarioVocabulary = splitVocabulary(scenarioContext?.vocabulary);

  return (
    <LearnerLayout
      headerTitle="Practice with Lina"
      headerSubtitle={sessionDetails?.scenarioTitle || "Conversation session"}
    >
      <div className="learner-page-stack">
        <button className="back-link" onClick={() => navigate("/home")}>
          {"\u2190 Back to Home"}
        </button>

        <MessageBanner type="success" text={successMessage} />
        <MessageBanner type="error" text={error} />

        {isLoading && <LoadingCard text="Loading practice session..." />}

        {!isLoading && sessionDetails && (
          <div className="practice-workspace">
            <section className="section-card practice-chat-panel">
              <div className="practice-panel-header">
                <div>
                  <div className="practice-live-kicker">
                    <span />
                    Live practice with Lina
                  </div>
                  <h2>{sessionDetails.scenarioTitle}</h2>
                  <p>
                    Speak or type naturally. Lina Coach will continue the
                    roleplay conversation.
                  </p>
                </div>

                <div className="practice-session-meta">
                  <span className="status-chip info">Lina Coach</span>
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
                  <span>{transcript.length} turns</span>
                </div>
              </div>

              <div className="conversation-stream">
                {transcript.length === 0 && !isSubmitting ? (
                  <div className="conversation-empty-state">
                    <div className="conversation-empty-visual">
                      <span />
                      <span />
                      <span />
                    </div>
                    <h3>Start practicing with Lina</h3>
                    <p>
                      Type or speak your first sentence. Lina Coach will answer
                      according to the selected scenario.
                    </p>
                    <div className="conversation-empty-cue">
                      <span>Ready when you are</span>
                    </div>
                  </div>
                ) : (
                  transcript.map((item, index) => {
                    const speakerClass = getSpeakerClass(item.speaker);
                    const isThinkingTurn = Boolean(item.isThinking);

                    return (
                      <div key={item.utteranceId || index}>
                        <div
                          className={`message-bubble-row ${speakerClass} ${
                            isThinkingTurn ? "typing-row" : ""
                          }`}
                        >
                          {speakerClass === "coach" && (
                            <div className="message-avatar" aria-hidden="true">
                              {getSpeakerIcon(item.speaker)}
                            </div>
                          )}
                          <div
                            className={`message-bubble ${
                              isThinkingTurn ? "typing-bubble" : ""
                            }`}
                          >
                            <div className="message-meta-line">
                              <span className="message-speaker">
                                {getSpeakerLabel(item.speaker)}
                              </span>
                              <span>{isThinkingTurn ? "Thinking" : `Turn ${index + 1}`}</span>
                            </div>
                            {isThinkingTurn ? (
                              <div className="typing-status" aria-live="polite">
                                <span>{item.text}</span>
                                <span
                                  className="typing-indicator"
                                  aria-hidden="true"
                                >
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              </div>
                            ) : (
                              <p>{item.text}</p>
                            )}
                          </div>
                          {speakerClass === "learner" && (
                            <div className="message-avatar" aria-hidden="true">
                              {getSpeakerIcon(item.speaker)}
                            </div>
                          )}
                        </div>

                        {speakerClass === "learner" &&
                          latestCorrection &&
                          latestCorrection.originalText === item.text && (
                          <div className="quick-tip-card">
                            <strong>Quick tip</strong>
                            {latestCorrection.correctedText && (
                              <p>
                                <span>Better:</span> {latestCorrection.correctedText}
                              </p>
                            )}
                            {latestCorrection.note && (
                              <p>
                                <span>Tip:</span> {latestCorrection.note}
                              </p>
                            )}
                            {latestCorrection.reviewCardCreated && (
                              <small>Added to Review Cards</small>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="practice-composer">
                <div>
                  <div className="composer-label-row">
                    <label className="continue-label" htmlFor="learner-response">
                      Your response
                    </label>
                    <span>{learnerText.trim().length} characters</span>
                  </div>

                  <textarea
                    id="learner-response"
                    className="input"
                    rows="4"
                    placeholder="Type your next line or use the Speak button..."
                    value={learnerText}
                    onChange={(e) => setLearnerText(e.target.value)}
                    onKeyDown={handleLearnerTextKeyDown}
                  />
                </div>

                <div className="composer-support-row">
                  <span>Lina + Voice practice mode</span>
                  <span>
                    {isListening
                      ? "Listening..."
                      : "Speak, edit if needed, then send"}
                  </span>
                </div>

                <div className="practice-actions-row">
                  <button
                    className={`btn-secondary ${isListening ? "listening-button" : ""}`}
                    onClick={handleToggleVoiceInput}
                    disabled={isSubmitting && !isListening}
                    aria-pressed={isListening}
                  >
                    {isListening ? "Stop Listening" : "Speak"}
                  </button>

                  <button
                    className="btn-primary send-turn-button"
                    onClick={handleSubmitTurn}
                    disabled={isSubmitting || isCompleting || !learnerText.trim()}
                  >
                    <span>{isSubmitting ? "Lina is thinking..." : "Ask Lina"}</span>
                  </button>

                  <button
                    className="btn-secondary"
                    onClick={handlePlayAiReply}
                    disabled={!aiReply}
                  >
                    Play Lina's Reply
                  </button>

                  <button className="btn-secondary" onClick={stopSpeaking}>
                    Stop Listening
                  </button>

                  <button
                    className="btn-secondary complete-session-button"
                    disabled={isSubmitting || isCompleting}
                    onClick={handleCompleteSession}
                  >
                    Complete Session
                  </button>
                </div>
              </div>
            </section>

            <aside className="practice-side-panel">
              <section className="section-card practice-live-card">
                <div className="side-card-heading">
                  <span className="side-card-icon">LC</span>
                  <div>
                    <p className="continue-label">Session Card</p>
                    <h3>Live practice with Lina</h3>
                  </div>
                </div>
                <strong>{sessionDetails.scenarioTitle}</strong>
                <p>{transcript.length || "No"} transcript turns recorded</p>
              </section>

              <section className="section-card scenario-goal-card">
                <div className="side-card-heading">
                  <span className="side-card-icon">GO</span>
                  <div>
                    <p className="continue-label">Goal</p>
                    <h3>Conversation goal</h3>
                  </div>
                </div>
                <p>{displayScenarioGoal}</p>

                {scenarioVocabulary.length > 0 && (
                  <>
                    <p className="continue-label vocabulary-label">
                      Useful phrases
                    </p>
                    <div className="vocabulary-chip-row compact">
                      {scenarioVocabulary.map((word) => (
                        <span key={word} className="vocabulary-chip">
                          {word}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </section>

              <section className="section-card voice-mode-card">
                <div className="side-card-heading">
                  <span className="side-card-icon">VO</span>
                  <div>
                    <p className="continue-label">Voice Practice</p>
                    <h3>Voice Practice</h3>
                  </div>
                </div>
                <p>
                  Use Speak to dictate your message. Use Play Lina's Reply to
                  hear the latest response.
                </p>
                <button
                  className="voice-mode-button"
                  onClick={handleToggleVoiceInput}
                  disabled={isSubmitting && !isListening}
                  aria-pressed={isListening}
                >
                  {isListening ? "Stop Listening" : "Start Speaking"}
                </button>
              </section>

              <section className="section-card practice-insight-card">
                <div className="side-card-heading">
                  <span className="side-card-icon">PR</span>
                  <div>
                    <p className="continue-label">Today's focus</p>
                    <h3>Conversation quality</h3>
                  </div>
                </div>
                <p>
                  Stay in the target language and use complete sentences.
                </p>

                <div className="practice-insight-grid">
                  <div>
                    <strong>{learnerTurns}</strong>
                    <span>Your turns</span>
                  </div>
                  <div>
                    <strong>{Math.max(transcript.length - learnerTurns, 0)}</strong>
                    <span>Lina turns</span>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        )}
      </div>
    </LearnerLayout>
  );
}

export default PracticePage;
