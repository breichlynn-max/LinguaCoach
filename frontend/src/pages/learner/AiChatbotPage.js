// quick lil note: this web page owns one main screen, so most user actions start around here.
// Learner page for open-ended Lina Coach chat outside a tracked practice session.
import { useEffect, useMemo, useRef, useState } from "react";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api, { getAiChatbotReply } from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import { getCefrLabel } from "../../utils/labels";
import { coachLanguage, coachPrompts } from "../../utils/coachPrompts";

const initialMessages = [
  {
    role: "assistant",
    content:
      "Hi! I am Lina Coach. Ask me for vocabulary help, grammar examples, useful phrases, or short conversation practice.",
  },
];

function AiChatbotPage() {
  const { sessionToken, currentUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [messages, setMessages] = useState(initialMessages);
  const [messageText, setMessageText] = useState("");
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [simulatedModeMessage, setSimulatedModeMessage] = useState("");
  const [error, setError] = useState("");
  const [mode, setMode] = useState("help");
  const busy = useRef(false);
  const stream = useRef(null);
  const target = coachLanguage(profile?.targetLearningLanguage ?? currentUser?.targetLearningLanguage);
  const prompts = coachPrompts(target);
  useEffect(() => {
    if (stream.current) stream.current.scrollTop = stream.current.scrollHeight;
  }, [messages,isSending]);

  useEffect(() => {
    const loadProfile = async () => {
      if (!sessionToken) {
        setIsLoadingProfile(false);
        return;
      }

      try {
        setIsLoadingProfile(true);
        const response = await api.post("/learners/profile", {
          sessionToken,
        });

        setProfile(response.data);
      } catch {
        setProfile(null);
      } finally {
        setIsLoadingProfile(false);
      }
    };

    loadProfile();
  }, [sessionToken]);

  const learnerName = useMemo(() => {
    return profile?.fullName?.trim() || profile?.username?.trim() || "You";
  }, [profile]);

  const handleSendMessage = async () => {
    if (busy.current || !sessionToken) return;
    const cleanMessage = messageText.trim();

    if (!cleanMessage) {
      setError("Please type a message first.");
      return;
    }

    const userMessage = {
      role: "user",
      content: cleanMessage,
    };

    const nextMessages = [...messages, userMessage];

    busy.current = true;
    try {
      setError("");
      setIsSending(true);
      setMessages(nextMessages);
      setMessageText("");

      const history = messages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content,
      }));

      const response = await getAiChatbotReply(
        sessionToken,
        cleanMessage,
        history,
        mode
      );

      setSimulatedModeMessage(
        response.isSimulated && response.modeMessage
          ? response.modeMessage
          : ""
      );

      setMessages([
        ...nextMessages,
        {
          role: "assistant",
          content: response.reply,
        },
      ]);
    } catch (err) {
      setMessages(messages);
      setMessageText(cleanMessage);
      const detail = err.response?.data?.message;
      setError(typeof detail === "string" ? detail :
        "Lina Coach is unavailable. Check that Ollama and the backend are running, then try again."
      );
    } finally {
      setIsSending(false);
      busy.current = false;
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <LearnerLayout
      headerTitle="Lina Coach"
      headerSubtitle="Ask Lina for language help and conversation practice"
    >
      <div className="learner-page-stack">
        <MessageBanner type="error" text={error} />

        {isLoadingProfile && <LoadingCard text="Preparing Lina Coach..." />}

        {!isLoadingProfile && (
          <div className="ai-chatbot-layout">
            <section className="section-card ai-chatbot-panel">
              <div className="ai-chatbot-header">
                <span className="coach-emblem" aria-hidden="true">✦</span><div>
                  <p className="continue-label">Personal tutor</p>
                  <h2>Lina Coach</h2>
                  <p>
                    Practice naturally, ask for examples, or get a quick grammar
                    explanation.
                  </p>
                </div>

                <div className="continue-badges">
                  <span className="status-chip info">Lina Coach</span>
                  {profile?.targetLearningLanguage && (
                    <span className="badge">
                      {target}
                    </span>
                  )}
                  {profile?.cefrSelfAssessment && (
                    <span className="badge">
                      {getCefrLabel(profile.cefrSelfAssessment)}
                    </span>
                  )}
                </div>
              </div>

              <div className="ai-chatbot-stream" ref={stream} aria-live="polite">
                {simulatedModeMessage && (
                  <p className="coach-mode" role="status">
                    {simulatedModeMessage}
                  </p>
                )}
                {messages.map((message, index) => {
                  const isLearner = message.role === "user";

                  return (
                    <div
                      key={`${message.role}-${index}`}
                      className={`message-bubble-row ${
                        isLearner ? "learner" : "coach"
                      }`}
                    >
                      {!isLearner && (
                        <div className="message-avatar" aria-hidden="true">
                          ✦
                        </div>
                      )}

                      <div className="message-bubble">
                        <div className="message-meta-line">
                          <span className="message-speaker">
                            {isLearner ? learnerName : "Lina Coach"}
                          </span>
                        </div>
                        <p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}} dir="auto">{index === 0 && message.role === "assistant" && target ? `Hi! I’m Lina. Let’s practice ${target} together. Choose conversation practice or ask for language help.` : message.content}</p>
                      </div>

                      {isLearner && (
                        <div className="message-avatar" aria-hidden="true">
                          {learnerName.slice(0,1).toUpperCase()}
                        </div>
                      )}
                    </div>
                  );
                })}
              {isSending&&<p className="coach-mode" role="status">Lina is preparing your reply…</p>}</div>

              <div className="ai-chatbot-composer">
                <textarea
                  className="input"
                  rows="3"
                  placeholder="Ask for a phrase, grammar help, or start a short conversation..."
                  value={messageText}
                  onChange={(event) => setMessageText(event.target.value)}
                  onKeyDown={handleKeyDown}
                />
                <button
                  className="btn-primary"
                  onClick={handleSendMessage}
                  disabled={isSending || !messageText.trim()}
                >
                  {isSending ? "Lina is thinking..." : "Ask Lina"}
                </button>
              </div>
            </section>

            <aside className="ai-chatbot-side coach-tools">
              <section className="section-card">
                <h3>Choose a coaching mode</h3>
                <p role="status" className="coach-mode">{mode === "conversation" ? `Conversation mode · ${target || "Target language"}` : "Language help mode"}</p>
                <div className="ai-prompt-list coach-mode-list">
                  {prompts.map((promptButton) => (
                    <button
                      key={promptButton.label}
                      className="btn-secondary"
                      disabled={isSending}
                      onClick={() => {
                        setError("");
                        setMode(promptButton.mode);
                        setMessageText(promptButton.prompt);
                      }}
                    >
                      {promptButton.label}
                    </button>
                  ))}
                </div>
              <p>Choose a prompt, edit it if you like, then send. Conversation mode uses your target language.</p><button className="btn-secondary" disabled={isSending} onClick={()=>{setMessages(initialMessages);setMessageText("");setError("");setMode("help")}}>New conversation</button></section>
            </aside>
          </div>
        )}
      </div>
    </LearnerLayout>
  );
}

export default AiChatbotPage;
