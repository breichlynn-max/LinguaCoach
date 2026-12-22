# START HERE

Use the Docker quick start for the simplest evaluator setup.

## 1. Prerequisites

- Docker Desktop or Docker Engine with Compose v2.
- Optional: a modern browser.

## 2. Start the complete stack

From the repository root:

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Linux/macOS:

```sh
cp .env.example .env
docker compose up --build
```

Wait for PostgreSQL, migrations, and demo seeding to complete.

## 3. Open the application

- Web: http://localhost:3000
- API Swagger: http://localhost:5049/swagger
- Health: http://localhost:5049/healthz

Demo login:

- Username: `demo`
- Password: `Demo123!`

The Docker stack uses deterministic demo AI responses, which are clearly
labeled as simulated. No Ollama installation or paid API key is needed.

## 4. Stop

```sh
docker compose down
```

For a clean database:

```sh
docker compose down -v
```

## Non-Docker

See the detailed backend, database, web, mobile, and environment-variable
instructions in [README.md](README.md).
