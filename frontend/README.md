# LinguaCoach Web

React web application for the LinguaCoach learner and operator portals.

## Prerequisites

- Node.js 22.13.0 or newer in the Expo-supported range.
- npm 10 or 11.
- A running LinguaCoach API.

## Install and run

```sh
npm ci
cp .env.example .env
npm start
```

Open http://localhost:3000.

Set `REACT_APP_API_BASE_URL` to the backend URL, including `/api`.

## Production build

```sh
npm run build
```

The build output is written to `build/`.

## Tests

```sh
npm test -- --watchAll=false
```

The repository-level Learning Studio tests are documented in the root README.
