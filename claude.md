## Overview

JDR Tabletop — real-time tabletop RPG board web application.
A game master (MJ) creates a room, uploads board images, and manages fog of war.
Players join via a 6-character code and move their own markers in real-time.

## Global rules

- Never use proprietary code in the project
- Always ask for validation of the solution before making any change
- Write all documentation and code in English
- Don't over comment
- Don't use emoji
- For all architecture changes, update Architecture.md
- For all relevant changes, update README.md
- Don't bypass any testing/linting rules
- Notify all impacts after changes

## Architecture

- Hosted on GitHub (`Andrews-Hef/custom_table_top`)
- Docker Compose for production (nginx + FastAPI + PostgreSQL 16)
- DevContainers configured for development (Python 3.13 + Bun + Docker-in-Docker)

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript 5 + Vite 6 + Biome |
| Backend | FastAPI (Python 3.13) + Uvicorn |
| Real-time | WebSockets (native FastAPI) |
| Database | PostgreSQL 16 + SQLAlchemy 2 (async) + Alembic |
| Image storage | Filesystem (Docker volume in production) |
| Package manager | Bun (frontend), hatchling/pip (backend) |

## Security

- Code must be as secure as possible
- Warn when you see a significant security issue even if unrelated to the current task
- `.env` files are for production
- `.env.dev` files are for development
- Auth is token-based (UUID stored in `localStorage`) — no JWT

---

## Python

- Run `ruff check . && ruff format .` after changes (from `backend/`)
- Do not use the `Any` type
- Filenames in `snake_case`
- Write Google-style docstrings
- Forbidden: adding `# noqa` or `# ruff: noqa` ignores

## TypeScript / React

- Run `bun check && bun boundaries && bun typecheck` after changes (from `frontend/`)
- Do not use the `any` type
- Filenames in `CamelCase`
- Write JSDoc with types
- Forbidden: adding `// biome-ignore` comments

## Database

- Migrations managed with Alembic (`backend/alembic/versions/`)
- Run `alembic upgrade head` from `backend/` after adding or modifying models
- All models inherit from `backend/app/models/base.py`

## Development

```bash
# Backend
cd backend && uvicorn app.main:app --reload

# Frontend
cd frontend && bun dev
```

## Production

```bash
docker compose up -d
```
