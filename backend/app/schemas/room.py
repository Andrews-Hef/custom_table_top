"""Schemas for room and player session endpoints."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RoomCreate(BaseModel):
    """Payload to create a new room."""

    name: str = Field(min_length=1, max_length=100)


class RoomResponse(BaseModel):
    """Public room information."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    name: str
    created_at: datetime


class RoomCreateResponse(RoomResponse):
    """Returned only on room creation - includes the MJ token."""

    mj_token: str


class PlayerJoinRequest(BaseModel):
    """Payload to join a room as a player."""

    pseudo: str = Field(min_length=1, max_length=50)
    token: str | None = Field(default=None, description="Existing player token for reconnect")


class PlayerJoinResponse(BaseModel):
    """Returned when a player successfully joins."""

    session_id: uuid.UUID
    pseudo: str
    token: str
    color: str
