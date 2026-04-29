"""Room and PlayerSession ORM models."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Room(Base):
    """A game room owned by one game master."""

    __tablename__ = "rooms"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(6), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    mj_token: Mapped[str] = mapped_column(String(36), unique=True, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=lambda: datetime.now(UTC))

    player_sessions: Mapped[list["PlayerSession"]] = relationship(
        back_populates="room", cascade="all, delete-orphan"
    )


class PlayerSession(Base):
    """A player session in a room."""

    __tablename__ = "player_sessions"
    __table_args__ = (UniqueConstraint("room_id", "pseudo", name="uq_room_pseudo"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    room_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"))
    pseudo: Mapped[str] = mapped_column(String(50), nullable=False)
    token: Mapped[str] = mapped_column(String(36), unique=True, index=True, nullable=False)
    color: Mapped[str] = mapped_column(String(7), nullable=False, default="#e63946")
    created_at: Mapped[datetime] = mapped_column(default=lambda: datetime.now(UTC))

    room: Mapped[Room] = relationship(back_populates="player_sessions")
