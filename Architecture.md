# Architecture

## Overview

A real-time tabletop RPG board web application.
Users join rooms and interact with a shared map via markers and a fog-of-war system.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript 5 + Vite 6 + Biome |
| Backend | FastAPI (Python 3.13) + Uvicorn |
| Real-time | WebSockets (native FastAPI) |
| Database | PostgreSQL 16 + SQLAlchemy 2 (async) + Alembic |
| Image storage | Filesystem (Docker volume in production) |
| Deployment | Docker Compose (nginx + FastAPI + PostgreSQL) |

## Project structure

```
jdr_table_top/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py          # get_db dependency
│   │   │   ├── images.py        # image upload/serve/delete
│   │   │   ├── rooms.py         # room create/join REST
│   │   │   └── ws.py            # WebSocket endpoint + handlers
│   │   ├── models/
│   │   │   ├── base.py
│   │   │   ├── image.py         # RoomImage
│   │   │   ├── marker.py        # Marker
│   │   │   └── room.py          # Room, PlayerSession
│   │   ├── schemas/
│   │   │   ├── image.py
│   │   │   ├── marker.py
│   │   │   └── room.py
│   │   ├── services/
│   │   │   └── connection_manager.py
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py
│   ├── alembic/
│   │   └── versions/001_initial.py
│   ├── alembic.ini
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── api/client.ts
│   │   ├── components/
│   │   │   ├── FogCanvas.tsx
│   │   │   ├── GameBoard.tsx
│   │   │   ├── ImageManager.tsx
│   │   │   ├── MarkerForm.tsx
│   │   │   ├── MarkerItem.tsx
│   │   │   ├── MarkerLayer.tsx
│   │   │   ├── PlayerList.tsx
│   │   │   ├── RoomLobby.tsx
│   │   │   └── Sidebar.tsx
│   │   ├── context/RoomContext.tsx
│   │   ├── types/index.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── biome.json
│   ├── nginx.conf
│   └── vite.config.ts
├── docker-compose.yml
└── .devcontainer/devcontainer.json
```

## Data model

```
Room
  id UUID PK
  code VARCHAR(6) UNIQUE       -- room join code
  name VARCHAR(100)
  mj_token VARCHAR(36) UNIQUE  -- MJ authentication secret

PlayerSession
  id UUID PK
  room_id UUID FK Room
  pseudo VARCHAR(50)
  token VARCHAR(36) UNIQUE     -- player authentication secret
  color VARCHAR(7)             -- assigned hex color
  UNIQUE(room_id, pseudo)

Marker
  id UUID PK
  room_id UUID FK Room
  session_id UUID FK PlayerSession (nullable = MJ-placed)
  label VARCHAR(100)
  description TEXT
  x FLOAT                      -- board position 0.0–1.0
  y FLOAT
  vision_radius FLOAT          -- fog reveal radius 0.0–0.5 (fraction of board width)
  color VARCHAR(7)

RoomImage
  id UUID PK
  room_id UUID FK Room
  filename VARCHAR(255)
  stored_path VARCHAR(512)
  display_order INT
```

## Real-time protocol

All WebSocket messages are JSON with a `type` field.

### Server → Client

| type | payload |
|---|---|
| `state` | Full room state snapshot on connect |
| `marker_created` | New marker data |
| `marker_updated` | Updated marker data |
| `marker_moved` | `{id, x, y}` |
| `marker_deleted` | `{id}` |
| `image_added` | Image metadata |
| `image_deleted` | `{id}` |
| `image_reordered` | `[{id, displayOrder}]` |
| `user_joined` | `{sessionId, pseudo, isMj}` |
| `user_left` | `{sessionId, pseudo}` |

### Client → Server

| type | fields | permission |
|---|---|---|
| `marker_create` | `data: {label, description, x, y, color}` | all |
| `marker_move` | `id`, `data: {x, y}` | owner or MJ |
| `marker_update` | `id`, `data: {label?, description?, color?}` | owner or MJ |
| `marker_delete` | `id` | MJ only |
| `fog_update` | `id`, `data: {vision_radius}` | MJ only |

## Fog of war

Rendered on a `<canvas>` (1920x1080) positioned over the board images.

- **Player view**: black overlay, vision circles erased via `globalCompositeOperation: destination-out` with a radial gradient for soft edges.
- **MJ view**: 8% opacity overlay, vision zones highlighted with a yellow circle outline.

`vision_radius` is stored as a fraction of the world width (0.0–0.5). On the canvas, the pixel radius is `vision_radius * 1920`.

## Authentication

Token-based, stored in `localStorage`. No JWT.

- MJ token: UUID returned once on room creation.
- Player token: UUID returned on join; can be reused for reconnection.
- WebSocket authenticates via `?token=` query parameter.

## Deployment

```
docker compose up -d
```

Starts three services: `db` (PostgreSQL), `backend` (FastAPI on port 8000), `frontend` (nginx on port 80 proxying `/api` and `/ws` to the backend).
