# JDR Tabletop

Real-time tabletop RPG board web application.
A game master creates a room, uploads board images, and manages fog of war.
Players join via a 6-character code and move their own markers.

## Features

- Multi-user real-time synchronisation via WebSockets
- Board built from stacked image layers uploaded by the MJ
- Draggable markers with label and description
- Fog of war: MJ controls each marker's vision radius
- Automatic reconnection on network drop
- Simple token-based auth, no account required

## Quick start (local development)

**Requirements:** Python 3.13+, PostgreSQL, Bun

```bash
# Start PostgreSQL then:

# Backend
cd backend
python -m venv .venv && source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -e .
uvicorn app.main:app --reload

# Frontend (separate terminal)
cd frontend
bun install
bun dev
```

Open `http://localhost:5173`.

## Production deployment

```bash
docker compose up -d
```

Open `http://localhost` (port 80).

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | - | asyncpg PostgreSQL connection string |
| `UPLOAD_DIR` | `./uploads` | Directory where images are stored |
| `MAX_UPLOAD_SIZE` | `10485760` | Max upload size in bytes (10 MB) |

Copy `.env.dev` and adjust for production (rename to `.env`).

## How to use

1. **MJ**: open the app, choose "Create room (MJ)", enter a name. Share the displayed room code with your players. Upload board images in the sidebar. Double-click the board to place a marker. Select a marker to edit it or set its vision radius.

2. **Players**: open the app, choose "Join room", enter the code and a pseudo. Drag your marker on the board. Only areas within a vision circle are visible through the fog.

## Development

```bash
# Backend linting
cd backend
ruff check . && ruff format .

# Frontend linting
cd frontend
bun check && bun typecheck
```

See [Architecture.md](Architecture.md) for detailed design documentation.
