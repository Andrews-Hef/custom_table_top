"""Schemas for marker operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MarkerCreate(BaseModel):
    """Payload to create a new marker via WebSocket."""

    label: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=2000)
    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)
    color: str = Field(default="#ffffff", pattern=r"^#[0-9a-fA-F]{6}$")


class MarkerUpdate(BaseModel):
    """Payload to update a marker's label, description or color."""

    label: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")


class MarkerMove(BaseModel):
    """Payload to move a marker."""

    x: float = Field(ge=0.0, le=1.0)
    y: float = Field(ge=0.0, le=1.0)


class FogUpdate(BaseModel):
    """Payload to update a marker's vision radius (MJ only)."""

    vision_radius: float = Field(ge=0.0, le=0.5)


class MarkerResponse(BaseModel):
    """Full marker data sent to clients."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    room_id: uuid.UUID
    session_id: uuid.UUID | None
    label: str
    description: str
    x: float
    y: float
    vision_radius: float
    color: str
    created_at: datetime
    updated_at: datetime
