# LinguaCoach Plus Demo

## Demo account

- Username: `demo`
- Password: `Demo123!`
- Email: `demo@linguacoach.local`
- Learning language: French
- CEFR level: A2

The account is created by the idempotent database seed. It contains fictional
completed and active practice sessions, transcript utterances, a correction,
and a due SRS card.

## Demo AI

Docker Compose sets `Ai__DemoMode=true`. Lina's replies are deterministic
simulated responses and are labeled by the API as `isSimulated=true`.
This mode requires no Ollama server or paid API key.

For real Ollama AI, set `Ai__DemoMode=false`, install Ollama, and download
`llama3.2:3b`.

## 3–5 minute presentation script

### 0:00–0:35 — Login

1. Open http://localhost:3000.
2. Log in with `demo` / `Demo123!`.
3. Explain that the account and learning records came from the idempotent seed.

### 0:35–1:15 — Personalized journey

1. Show the learner home page and language/level profile.
2. Explain that the target language is French and the CEFR level is A2.
3. Open the Learning Studio and show the guided exercise or phrasebook.

### 1:15–2:05 — Interactive exercises

1. Start a lesson.
2. Complete a multiple-choice or typed exercise.
3. Show immediate feedback and progress/XP updates.

### 2:05–2:55 — Lina coaching

1. Open Lina Coach.
2. Ask for a short French conversation or grammar explanation.
3. Explain that Docker demo mode uses clearly labeled simulated responses.
4. If Ollama is configured, show a real AI response instead.

### 2:55–3:35 — Sessions and progress

1. Open Sessions and show the completed and active demo sessions.
2. Open session details/corrections.
3. Show the SRS review queue and a due card.

### 3:35–4:15 — Profile and responsive UI

1. Open Profile.
2. Show interface language, target language, CEFR settings, and consent controls.
3. Resize the browser to tablet/mobile widths and show responsive navigation.

### 4:15–5:00 — Mobile

1. Start Expo Web or the mobile app.
2. Log in with the demo account.
3. Show mobile safe-area layout, keyboard handling, navigation, and profile
   scrolling.
4. End by explaining that real AI requires Ollama and demo AI requires no key.
