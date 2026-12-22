# LinguaCoach Project Study Guide

This guide explains the project in plain language so you can present it, debug it, and modify it when asked.

## Big Picture

LinguaCoach has three main parts:

1. Backend: `backend/LinguaCoach`
   - ASP.NET Core Web API.
   - Stores users, sessions, scenarios, transcripts, corrections, SRS cards, and password reset tokens.
   - Talks to PostgreSQL through Entity Framework Core.
   - Talks to Ollama for AI scenario/chat/practice replies.

2. Frontend: `frontend`
   - React web portal.
   - Has learner pages and operator/admin pages.
   - Uses Axios to call the backend at `https://localhost:7187/api`.

3. Mobile: `mobile/LinguaCoachMobile`
   - Expo React Native app.
   - Reuses the same backend API.
   - Stores the mobile session token in AsyncStorage.

Do not manually edit generated dependency files like `package-lock.json` or EF Core `*.Designer.cs` migration files unless you know exactly why. They are produced by tools.

## How To Run

Backend in Visual Studio 2022:

1. Open `backend/LinguaCoach/LinguaCoach.sln`.
2. Set `LinguaCoach.Api` as the startup project.
3. Check the PostgreSQL connection string in `backend/LinguaCoach/LinguaCoach.Api/appsettings.json`.
4. Press Run. Swagger should open in development.

Frontend in VS Code:

```powershell
cd frontend
npm install
npm start
```

Mobile in VS Code:

```powershell
cd mobile/LinguaCoachMobile
npm install
npm start
```

## Backend Map

`Program.cs`
- Registers controllers, Swagger, CORS, PostgreSQL, email service, starter scenario service, and Ollama AI service.
- If you need a new service, register it here with dependency injection.

`LinguaCoach.Domain/Entities`
- Database-shaped C# classes.
- Examples:
  - `User`: learner/operator account.
  - `Scenario`: practice situation.
  - `PracticeSession`: one learner attempt.
  - `Utterance`: one transcript message.
  - `Correction`: grammar/vocabulary correction.
  - `SrsCard`: review flashcard.
  - `PasswordResetToken`: secure reset token hash.

`LinguaCoach.Infrastructure/Persistence/AppDbContext.cs`
- Maps C# entities to PostgreSQL tables and columns.
- If you add a new database property, add it to the entity and configure it here.
- Then create an EF migration.

`Controllers`
- Receive HTTP requests from web/mobile.
- Common routes:
  - `AuthController`: signup, login, logout, forgot password, reset password.
  - `LearnersController`: profile and profile updates.
  - `ScenariosController`: learner scenario list.
  - `PracticeController`: start sessions, transcript, submit turns, complete practice.
  - `AiController`: Ollama scenario generation, practice reply, chatbot.
  - `SrsController`: review-card queue and answer scheduling.
  - `Operator*Controller`: admin/operator dashboard and management.

`Models`
- Request/response DTOs.
- A request DTO describes JSON coming into the backend.
- A response DTO describes JSON sent back to frontend/mobile.

`Services/Ai/OllamaAiScenarioService.cs`
- Builds prompts.
- Calls Ollama.
- Parses JSON from AI output.
- Has fallbacks when the model fails or returns messy text.

`Services/Scenarios/BasicScenarioService.cs`
- Ensures starter lessons exist: restaurant, hotel, pharmacy.
- Uses the learner's target language and CEFR level.

`Services/Email/SmtpEmailService.cs`
- Sends password reset emails through SMTP.
- The README explains Gmail app password setup.

## Frontend Map

`src/index.js`
- React entry point.
- Mounts the app into `public/index.html`.

`src/App.js`
- Very small root component.
- Renders `AppRouter`.

`src/router/AppRouter.js`
- Central route table.
- Public auth pages are open.
- Learner pages are wrapped with `LearnerRoute`.
- Operator pages are wrapped with `OperatorRoute`.

`src/context/AuthContext.js`
- Stores session token, user role, user id, and current profile.
- Persists auth data in `localStorage`.
- Provides `login`, `logout`, and `updateCurrentUserProfile`.

`src/services/api.js`
- Shared Axios client.
- Change `baseURL` here if the backend URL changes.

`src/pages/auth`
- Login, signup, forgot password, reset password, operator login.

`src/pages/learner`
- `HomePage`: learner dashboard, daily lessons, custom AI scenario generation.
- `PracticePage`: live roleplay, transcript, voice input/output, AI correction.
- `SessionsPage`: practice history.
- `SessionReviewPage`: detailed session/correction review.
- `SrsPage`: spaced repetition review.
- `AiChatbotPage`: free-form Lina Coach chat.
- `ProfilePage`: profile and consent updates.

`src/pages/operator`
- Dashboard, analytics, learners, sessions, scenarios, session details.

`src/styles`
- `global.css`: base styles and many shared components.
- `learner.css`: learner-specific layout and dashboard styles.
- `theme.css`: design tokens such as colors and shadows.

## Mobile Map

`src/app/index.tsx`
- Main Expo screen.
- Handles auth, dashboard, practice, review, Lina chat, profile, and bottom tabs.
- The file is large, so comments divide it into state, loading, derived data, handlers, render helpers, and styles.

`src/context/AuthContext.tsx`
- Mobile auth storage.
- Saves session token in AsyncStorage.
- Reloads the profile from the backend after login/signup/startup.

`src/services/linguacoachApi.ts`
- Typed mobile API client.
- Each exported function calls one backend endpoint.
- If an endpoint changes, update the matching TypeScript interface and function here.

`src/config/api.ts`
- Mobile backend URL.
- For a real phone, use the laptop LAN IP, not `localhost`.

`src/utils/labels.ts`
- Converts enum numbers into display labels.

## Common Modification Questions

### Add a New Language

1. Backend: update `LinguaCoach.Domain/Enums/Language.cs`.
2. Frontend: update `frontend/src/utils/labels.js`.
3. Mobile: update `mobile/LinguaCoachMobile/src/utils/labels.ts`.
4. Mobile API type: update `LanguageValue` in `mobile/LinguaCoachMobile/src/services/linguacoachApi.ts`.
5. Voice: update `frontend/src/utils/languageVoiceMap.js` and `getSpeechLanguageCode` in mobile `index.tsx`.
6. If the database stores enum numbers, create and apply a migration only if the schema itself changes.

### Add a New Profile Field

1. Add the property to `User.cs`.
2. Map it in `AppDbContext.cs`.
3. Create an EF migration.
4. Add it to request/response DTOs:
   - `SignupRequest`
   - `LearnerProfileResponse`
   - `UpdateProfileRequest`
5. Update `AuthController`, `LearnersController`, frontend `ProfilePage`, frontend `AuthContext`, mobile `LearnerProfile`, mobile `signup`, and mobile profile UI.

### Add a New API Endpoint

1. Create or edit a controller method.
2. Create request/response DTOs in `Models`.
3. Use `AppDbContext` for database reads/writes.
4. Test in Swagger.
5. Add a frontend function in `frontend/src/services/api.js` or call `api.post(...)`.
6. Add a mobile function in `mobile/LinguaCoachMobile/src/services/linguacoachApi.ts`.

### Change the Backend URL

Frontend:
- Edit `frontend/src/services/api.js`.

Mobile:
- Edit `mobile/LinguaCoachMobile/src/config/api.ts`.
- For phone testing, use your computer IP address on the same Wi-Fi network.

### Change AI Behavior

Practice replies:
- Edit prompt-building and fallback methods in `OllamaAiScenarioService.cs`.
- Check `GeneratePracticeReplyAsync`.

Scenario generation:
- Check `GenerateScenarioAsync` and the learner scenario generation flow in `AiController`.

Frontend learner custom scenario form:
- `frontend/src/pages/learner/HomePage.js`.

Mobile custom scenario form:
- `mobile/LinguaCoachMobile/src/app/index.tsx`.

### Change Daily Starter Lessons

Backend source:
- `BasicScenarioService.cs`.

Frontend matching logic:
- `DEFAULT_PATH_TITLES` in `frontend/src/pages/learner/HomePage.js`.

Mobile matching logic:
- `DEFAULT_PATH_TITLES` in `mobile/LinguaCoachMobile/src/app/index.tsx`.

### Change SRS Scheduling

Backend:
- `SrsController.cs`.
- Look for interval/ease-factor logic when answering a card.

Frontend:
- `frontend/src/pages/learner/SrsPage.js`.

Mobile:
- SRS section and `handleAnswerCard` in `mobile/LinguaCoachMobile/src/app/index.tsx`.

### Change Password Reset

Backend:
- `AuthController.cs`.
- `PasswordResetToken.cs`.
- `SmtpEmailService.cs`.

Frontend:
- `ForgotPasswordPage.js`.
- `ResetPasswordPage.js`.

Mobile:
- Auth reset mode in `mobile/LinguaCoachMobile/src/app/index.tsx`.

## What To Say In A Presentation

Use this short explanation:

LinguaCoach is a language-learning system with a C# ASP.NET backend, React web portal, and Expo mobile app. Learners sign up with language and CEFR preferences, choose or generate practice scenarios, chat with Lina Coach, receive corrections, and review mistakes through spaced repetition. Operators can view learners, sessions, scenarios, corrections, and analytics. The backend stores the data in PostgreSQL through EF Core and uses Ollama for local AI responses.

## Files You Usually Should Not Hand-Edit

- `frontend/package-lock.json`
- `mobile/LinguaCoachMobile/package-lock.json`
- `backend/LinguaCoach/LinguaCoach.Infrastructure/Migrations/*.Designer.cs`
- `backend/LinguaCoach/LinguaCoach.Infrastructure/Migrations/AppDbContextModelSnapshot.cs` unless you understand EF migrations
- `.vs`, `bin`, `obj`, `node_modules`, build output folders

## Debugging Checklist

1. Backend not responding:
   - Is Visual Studio running `LinguaCoach.Api`?
   - Does Swagger open?
   - Is PostgreSQL running?
   - Is the connection string correct?

2. Frontend API error:
   - Check `frontend/src/services/api.js`.
   - Confirm backend HTTPS port.
   - Check browser console/network tab.

3. Mobile API error:
   - Check `mobile/LinguaCoachMobile/src/config/api.ts`.
   - Use laptop IP for a real phone.
   - Make sure backend CORS allows the origin in development.

4. AI not replying:
   - Is Ollama running?
   - Is the model name in `appsettings.json` available locally?
   - Check backend logs.

5. Password reset email not sent:
   - Check SMTP settings in `appsettings.Development.json`.
   - Use a Gmail app password, not your normal Gmail password.
   - In development, the backend may return a demo token when email is unavailable.
