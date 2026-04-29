"""REST endpoints for room creation and player joining."""

import secrets
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.models.room import PlayerSession, Room
from app.schemas.room import (
    PlayerJoinRequest,
    PlayerJoinResponse,
    RoomCreate,
    RoomCreateResponse,
    RoomResponse,
)

router = APIRouter(prefix="/api/rooms", tags=["rooms"])

_ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
_PLAYER_COLORS = [
    "#e63946",
    "#457b9d",
    "#2a9d8f",
    "#e9c46a",
    "#f4a261",
    "#a8dadc",
    "#6a4c93",
    "#1db954",
]


def _generate_code() -> str:
    """Generate a random 6-character room code."""
    return "".join(secrets.choice(_ROOM_CODE_CHARS) for _ in range(6))


@router.post("", response_model=RoomCreateResponse, status_code=201)
async def create_room(
    body: RoomCreate,
    db: AsyncSession = Depends(get_db),
) -> RoomCreateResponse:
    """Create a new room and return the MJ token."""
    code = _generate_code()
    while (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none():
        code = _generate_code()

    room = Room(code=code, name=body.name, mj_token=str(uuid.uuid4()))
    db.add(room)
    await db.commit()
    await db.refresh(room)
    return RoomCreateResponse.model_validate(room)


@router.get("/{code}", response_model=RoomResponse)
async def get_room(
    code: str,
    db: AsyncSession = Depends(get_db),
) -> RoomResponse:
    """Return public room information by code."""
    room = (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return RoomResponse.model_validate(room)


@router.post("/{code}/join", response_model=PlayerJoinResponse)
async def join_room(
    code: str,
    body: PlayerJoinRequest,
    db: AsyncSession = Depends(get_db),
) -> PlayerJoinResponse:
    """Join a room as a player. Returns an existing session when token matches."""
    room = (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")

    # Reconnect path: token provided and matches an existing session
    if body.token:
        existing = (
            await db.execute(
                select(PlayerSession).where(
                    PlayerSession.token == body.token,
                    PlayerSession.room_id == room.id,
                )
            )
        ).scalar_one_or_none()
        if existing:
            return PlayerJoinResponse(
                session_id=existing.id,
                pseudo=existing.pseudo,
                token=existing.token,
                color=existing.color,
            )

    # Check pseudo availability
    taken = (
        await db.execute(
            select(PlayerSession).where(
                PlayerSession.room_id == room.id,
                PlayerSession.pseudo == body.pseudo,
            )
        )
    ).scalar_one_or_none()
    if taken:
        raise HTTPException(status_code=409, detail="Pseudo already taken in this room")

    # Assign a color based on current session count
    session_count = len(
        (
            await db.execute(
                select(PlayerSession).where(PlayerSession.room_id == room.id)
            )
        )
        .scalars()
        .all()
    )
    color = _PLAYER_COLORS[session_count % len(_PLAYER_COLORS)]

    session = PlayerSession(
        room_id=room.id,
        pseudo=body.pseudo,
        token=str(uuid.uuid4()),
        color=color,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    return PlayerJoinResponse(
        session_id=session.id,
        pseudo=session.pseudo,
        token=session.token,
        color=session.color,
    )
