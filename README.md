# LinguaCoach Plus

LinguaCoach Plus is an original language-learning platform with a .NET backend,
PostgreSQL database, React web portal, and Expo React Native mobile application.
It supports learner registration, personalized language settings, guided
exercises, tracked practice sessions, corrections, spaced repetition, and
optional Lina AI coaching.

## Objectives

- Give learners structured real-world language practice.
- Keep learning progress and session history persistent.
- Provide a responsive learner and operator web experience.
- Provide a mobile learner experience for Android, iOS, and Expo Web.
- Keep database, backend, web, and mobile setup reproducible on a new computer.

## Main features

- Learner signup, login, logout, profile management, and password reset.
- English, French, Arabic, Spanish, and German learning language options.
- Learning Studio exercises, phrasebook, XP, streaks, goals, and mistake review.
- Scenario-based practice with transcript, corrections, scoring, and history.
- Spaced repetition review cards.
- Lina Coach conversation and language-help chat.
- Operator dashboard, scenario management, learner/session views, and analytics.
- Optional deterministic demo AI mode with explicit simulated-response labels.
- Mobile keyboard handling, safe areas, RTL support, and responsive navigation.

## Technology stack

| Component | Technology |
| --- | --- |
| Backend | .NET 9, ASP.NET Core, EF Core 9 |
| Database | PostgreSQL 16 |
| Web | React 19, Create React App 5, Axios |
| Mobile | Expo SDK 58, React Native 0.88, React 19 |
| AI | Local Ollama (optional), deterministic demo mode |
| Containers | Docker Compose, PostgreSQL, Nginx |

## Architecture

```text
React web / Expo mobile
          |
          | HTTP/JSON
          v
ASP.NET Core API
  - Auth and profile
  - Scenarios and practice
  - Corrections and SRS
  - Optional Ollama AI
          |
          v
PostgreSQL (EF Core migrations)
```

The web and mobile clients call the same API. The mobile app uses
`EXPO_PUBLIC_API_BASE_URL`; the web app uses `REACT_APP_API_BASE_URL`.

## Repository structure

```text
backend/LinguaCoach/       .NET solution, API, domain, EF Core migrations
frontend/                  React web application
mobile/LinguaCoachMobile/  Expo React Native application
docs/                      Standalone static Learning Studio preview
tests/                     Learning Studio logic and DOM smoke tests
scripts/                   Docker startup helpers
docker-compose.yml         PostgreSQL, API, and web stack
START-HERE.md              Evaluator quick start
DEMO.md                    Demo account and presentation walkthrough
```

## Prerequisites

### Docker quick start

- Docker Desktop 4.x or Docker Engine with Compose v2.
- No local PostgreSQL, .NET, or Node installation is required for the
  containerized stack.

### Non-Docker development

- .NET 9 SDK. The project was verified with SDK `9.0.300`.
- PostgreSQL 16 or a compatible PostgreSQL server.
- Node.js `22.13.0` or newer within the Expo-supported engine range.
- npm 10 or 11.
- Optional: Ollama with a downloaded model for real AI.
- Optional: SMTP server for password-reset email.

The backend targets `net9.0`. The Expo mobile project requires the Node engine
declared by Expo SDK 58 (`^22.13.0 || ^24.3.0 || ^26.0.0 || >=27.0.0`).

## Quick start with Docker

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Cross-platform:

```sh
cp .env.example .env
docker compose up --build
```

Services:

- Web: `http://localhost:3000`
- API: `http://localhost:5049`
- Swagger: `http://localhost:5049/swagger`
- Health: `http://localhost:5049/healthz`
- PostgreSQL: host port `5432` when exposed by a local override

Docker Compose applies EF Core migrations and seeds the demo account every
startup. It is idempotent: repeated startup does not create duplicate users,
scenarios, sessions, corrections, or SRS cards.

The Docker stack enables `Ai:DemoMode=true`, so Lina responses are deterministic
and explicitly labeled simulated. Real Ollama is not required.

Stop:

```sh
docker compose down
```

Remove the temporary database:

```sh
docker compose down -v
```

## Non-Docker setup

### 1. PostgreSQL and backend

Create a PostgreSQL database, then configure the connection string. Do not
commit credentials.

PowerShell:

```powershell
$env:ConnectionStrings__Default = "Host=localhost;Port=5432;Database=linguacoach;Username=postgres;Password=YOUR_PASSWORD"
$env:Database__ApplyMigrations = "true"
$env:Database__SeedDemoData = "true"
$env:Ai__DemoMode = "true"
dotnet restore backend/LinguaCoach/LinguaCoach.sln
dotnet run --project backend/LinguaCoach/LinguaCoach.Api/LinguaCoach.Api.csproj --launch-profile http
```

The API listens on `http://0.0.0.0:5049` with the `http` profile.

To use EF Core migrations explicitly:

```powershell
dotnet tool install --global dotnet-ef --version 9.0.15
dotnet ef database update `
  --project backend/LinguaCoach/LinguaCoach.Infrastructure `
  --startup-project backend/LinguaCoach/LinguaCoach.Api
```

`Database__ApplyMigrations=true` is an alternative automatic migration path.

### 2. Web application

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm start
```

Set `REACT_APP_API_BASE_URL` to the API URL. The default example uses
`https://localhost:7187/api`; use `http://localhost:5049/api` for the HTTP
development profile or the Docker API.

Production build:

```powershell
npm run build
```

### 3. Mobile application

```powershell
cd mobile/LinguaCoachMobile
Copy-Item .env.example .env
npm ci
npx expo start
```

Backend URL rules:

- Expo Web / iOS simulator: `https://localhost:7187/api` or
  `http://localhost:5049/api`.
- Android emulator: `http://10.0.2.2:5049/api`.
- Physical phone: `http://YOUR_LAPTOP_LAN_IP:5049/api`.
- Deployed backend: use the public HTTPS API URL.

Never use `localhost` for a physical phone: localhost refers to the phone.

EAS Android preview APK configuration is included in
`mobile/LinguaCoachMobile/eas.json`. It does not contain or generate an APK.
An APK is generated only after running the EAS command and completing any
required EAS account/authentication steps.

```powershell
cd mobile/LinguaCoachMobile
npx eas-cli build -p android --profile preview
```

## Environment variables

### Backend

| Variable | Purpose |
| --- | --- |
| `ConnectionStrings__Default` | PostgreSQL connection string |
| `Database__ApplyMigrations` | Apply EF Core migrations on startup |
| `Database__SeedDemoData` | Seed the idempotent demo account/data |
| `Cors__AllowedOrigins__0` | One allowed production web origin |
| `Ollama__BaseUrl` | Ollama API URL |
| `Ollama__Model` | Ollama model name |
| `Ai__DemoMode` | Deterministic simulated AI responses |
| `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, `Smtp__FromEmail` | Optional reset-email configuration |
| `Frontend__BaseUrl` | Frontend URL used by password-reset links |

`backend/LinguaCoach/LinguaCoach.Api/appsettings.Example.json` contains safe
example values. Copy it to `appsettings.Development.json` only for local
configuration; that file is ignored by Git.

### Web

`frontend/.env.example`:

```text
REACT_APP_API_BASE_URL=http://localhost:5049/api
```

### Mobile

`mobile/LinguaCoachMobile/.env.example` contains emulator, simulator, and
physical-device examples.

## Demo account

The database seed creates:

- Identifier: `demo`
- Password: `Demo123!`
- Email: `demo@linguacoach.local`
- Learning language: French
- CEFR level: A2

The account includes completed and active practice sessions, transcript
utterances, a correction, and a due SRS card. These are fictional demo records.

## AI configuration

Real AI uses a local Ollama server. It is optional and requires:

```sh
ollama pull llama3.2:3b
ollama serve
```

Set `Ai__DemoMode=false` (or omit it) to use real Ollama. Set
`Ai__DemoMode=true` to use deterministic simulated responses. Demo responses
include `isSimulated=true` and a `modeMessage` identifying them as simulated.
The real AI path is not replaced when demo mode is disabled.

Ollama is a local external service. A paid cloud API key is not required.

## Database initialization

EF Core migrations are in:

```text
backend/LinguaCoach/LinguaCoach.Infrastructure/Migrations/
```

The seed is implemented in:

```text
backend/LinguaCoach/LinguaCoach.Api/Services/DemoDataSeeder.cs
```

The seed uses the application's existing `Microsoft.AspNetCore.Identity`
`PasswordHasher<User>` format and the same `identity-v1:` prefix used by auth.

## API documentation

- Swagger UI: `/swagger` in Development.
- Health: `GET /healthz`.
- Auth: `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`,
  `/api/auth/forgot-password`, `/api/auth/reset-password`.
- Learner: `/api/learners/profile`, `/api/learners/update-profile`.
- Scenarios: `/api/scenarios/list`.
- Practice: `/api/practice/start`, `/api/practice/submit-turn`,
  `/api/practice/transcript`, `/api/practice/complete`,
  `/api/practice/history`, `/api/practice/details`.
- AI: `/api/ai/practice-reply`, `/api/ai/chatbot`,
  `/api/ai/generate-learner-scenario`.
- SRS: `/api/srs/queue`, `/api/srs/answer`.

## Testing

```sh
node --test tests/studio.test.mjs
node tests/studio-dom-smoke.mjs
```

Backend:

```sh
dotnet restore backend/LinguaCoach/LinguaCoach.sln
dotnet build backend/LinguaCoach/LinguaCoach.sln --no-restore
```

Web:

```sh
cd frontend
npm ci
npm run build
```

Mobile:

```sh
cd mobile/LinguaCoachMobile
npm ci
npx tsc --noEmit
npm run lint
npx expo-doctor
npx expo export --platform android --output-dir dist-verify
```

The full project TypeScript check is currently expected to pass after the
compatibility fixes in the mobile source.

## Screenshots

No real application screenshots are currently stored in the repository.
Do not claim a screenshot or deployment URL exists until it has been captured.

## Troubleshooting

- **PostgreSQL connection fails:** verify host, port, database, username, and
  password. Docker users should use the service name `postgres`, not localhost.
- **Docker API is unhealthy:** inspect `docker compose logs backend`.
- **Frontend cannot reach API:** verify `REACT_APP_API_BASE_URL` and CORS.
- **Physical phone cannot reach API:** use the laptop LAN IP and HTTP port 5049.
- **Expo Go incompatible:** use Expo Web or update the Expo Go app.
- **Ollama unavailable:** enable `Ai__DemoMode=true` for deterministic demo AI.
- **Password reset email unavailable:** configure SMTP or use development
  reset-token behavior only for local testing.

## Known limitations

- Progress stored by the native Learning Studio is local AsyncStorage and is not
  synchronized with PostgreSQL.
- Native speech/listening support depends on platform/browser capabilities.
- Docker Compose demo AI mode is deterministic, not a real language model.
- SMTP is optional and is not configured by default.
- No production secrets, deployment URLs, APK, IPA, or screenshots are included.
- Production HTTPS, authentication hardening, secrets management, and hosting
  remain deployment-specific tasks.

## GitHub submission

This repository is intended to be cloned and run without personal machine
configuration. Never commit `.env`, `appsettings.Development.json`,
`node_modules`, build output, certificates, database dumps, or private keys.
