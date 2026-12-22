// quick lil note: this web page owns one main screen, so most user actions start around here.
import { useEffect, useState } from "react";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";
import MessageBanner from "../../components/common/MessageBanner";
import LoadingCard from "../../components/common/LoadingCard";
import EmptyStateCard from "../../components/common/EmptyStateCard";
import SectionHeader from "../../components/common/SectionHeader";

function SrsPage() {
  const { sessionToken } = useAuth();

  const [cards, setCards] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [answeringCardId, setAnsweringCardId] = useState("");
  const [selectedCardId, setSelectedCardId] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [revealedCardId, setRevealedCardId] = useState("");

  const loadQueue = async () => {
    if (!sessionToken) {
      setError("No session token found.");
      setIsLoading(false);
      return;
    }

    try {
      setError("");
      setIsLoading(true);

      const response = await api.post("/srs/queue", {
        sessionToken,
      });

      setCards(response.data);
    } catch (err) {
      setError(err.response?.data || "Failed to load SRS queue.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (sessionToken) {
      loadQueue();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken]);

  const handleAnswer = async (cardId, rating) => {
    try {
      setAnsweringCardId(cardId);
      setSuccessMessage("");
      setErrorMessage("");

      await api.post("/srs/answer", {
        sessionToken,
        cardId,
        rating,
      });

      setSuccessMessage("Card reviewed successfully.");

      if (selectedCardId === cardId) {
        setSelectedCardId("");
      }

      if (revealedCardId === cardId) {
        setRevealedCardId("");
      }

      await loadQueue();
    } catch (err) {
      setErrorMessage(err.response?.data || "Failed to submit SRS answer.");
    } finally {
      setAnsweringCardId("");
    }
  };

  const selectedCard =
    cards.find((card) => card.cardId === selectedCardId) || cards[0] || null;
  const selectedCardIndex = selectedCard
    ? cards.findIndex((card) => card.cardId === selectedCard.cardId)
    : -1;
  const progressPercent =
    cards.length > 0 && selectedCardIndex >= 0
      ? Math.round(((selectedCardIndex + 1) / cards.length) * 100)
      : 0;
  const revealed = Boolean(selectedCard && revealedCardId === selectedCard.cardId);

  return (
    <LearnerLayout
      headerTitle="Practice Hub"
      headerSubtitle="Strengthen what you learned"
    >
      <div className="learner-page-stack">
        <section className="section-card practice-hub-top-card">
          <div>
            <div className="practice-hub-icon">SRS</div>
          </div>
          <div>
            <p className="continue-label">Due today</p>
            <h2 className="continue-title">
              {cards.length} card{cards.length !== 1 ? "s" : ""} ready
            </h2>
            <p className="continue-description">
              Review weak points from previous sessions and keep the memory
              curve working in your favor.
            </p>
            <div className="home-progress-meter srs-progress-meter">
              <span style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        </section>

        <MessageBanner type="success" text={successMessage} />
        <MessageBanner type="error" text={errorMessage || error} />

        {isLoading && <LoadingCard text="Loading practice hub..." />}

        {!isLoading && !error && cards.length === 0 && (
          <EmptyStateCard text="All caught up. No due review cards right now." />
        )}

        {!isLoading && !error && selectedCard && (
          <div className="home-layout-grid">
            <section className="home-main-column">
              <div className="section-card practice-main-card">
                <p className="practice-card-label">Prompt</p>
                <h2 className="practice-front-text">{selectedCard.frontText}</h2>

                {!revealed && (
                  <button
                    className="btn-primary"
                    onClick={() => setRevealedCardId(selectedCard.cardId)}
                  >
                    Reveal Answer
                  </button>
                )}

                {revealed && (
                  <>
                    <div className="practice-answer-box">
                      <p className="practice-card-label">Answer</p>
                      <p className="practice-answer-text">
                        {selectedCard.backText}
                      </p>
                    </div>

                    <div className="practice-actions-grid">
                      <button
                        className="btn-secondary"
                        disabled={answeringCardId === selectedCard.cardId}
                        onClick={() => handleAnswer(selectedCard.cardId, "Again")}
                      >
                        Again
                      </button>

                      <button
                        className="btn-secondary"
                        disabled={answeringCardId === selectedCard.cardId}
                        onClick={() => handleAnswer(selectedCard.cardId, "Good")}
                      >
                        Hard
                      </button>

                      <button
                        className="btn-secondary"
                        disabled={answeringCardId === selectedCard.cardId}
                        onClick={() => handleAnswer(selectedCard.cardId, "Good")}
                      >
                        Good
                      </button>

                      <button
                        className="btn-primary"
                        disabled={answeringCardId === selectedCard.cardId}
                        onClick={() => handleAnswer(selectedCard.cardId, "Easy")}
                      >
                        Easy
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>

            <aside className="home-side-column">
              <SectionHeader
                title="Review Queue"
                subtitle="Choose a card or continue from the top."
              />

              <div className="queue-list">
                {cards.map((card, index) => (
                  <div
                    key={card.cardId}
                    className={`section-card queue-card ${
                      selectedCard?.cardId === card.cardId ? "selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedCardId(card.cardId);
                      setRevealedCardId("");
                    }}
                  >
                    <div>
                      <p className="queue-card-order">Card {index + 1}</p>
                      <p className="queue-card-text">{card.frontText}</p>
                    </div>

                    <span className="badge">
                      {selectedCard?.cardId === card.cardId ? "Selected" : "Due"}
                    </span>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        )}
      </div>
    </LearnerLayout>
  );
}

export default SrsPage;
