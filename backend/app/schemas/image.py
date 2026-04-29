"""Schemas for image operations."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class RoomImageResponse(BaseModel):
    """Image data sent to clients."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    room_id: uuid.UUID
    filename: str
    display_order: int
    created_at: datetime


class ImageReorderItem(BaseModel):
    """One item in a reorder request."""

    id: uuid.UUID
    display_order: int


class ImageReorderRequest(BaseModel):
    """Payload to reorder images."""

    items: list[ImageReorderItem]
