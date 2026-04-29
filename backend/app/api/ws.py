"""WebSocket endpoint and per-message handlers."""

import uuid

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import AsyncSessionLocal
from app.models.image import RoomImage
from app.models.marker import Marker
from app.models.room import PlayerSession, Room
from app.schemas.marker import FogUpdate, MarkerCreate, MarkerMove, MarkerUpdate
from app.services.connection_manager import ConnectedClient, manager

router = APIRouter()


async def _get_room_state(db: AsyncSession, room: Room) -> dict[str, object]:
    """Build the full room state snapshot to send on connect."""
    markers_rows = (
        await db.execute(select(Marker).where(Marker.room_id == room.id))
    ).scalars().all()
    images_rows = (
        await db.execute(
            select(RoomImage)
            .where(RoomImage.room_id == room.id)
            .order_by(RoomImage.display_order)
        )
    ).scalars().all()

    markers: list[dict[str, object]] = [
        {
            "id": str(m.id),
            "roomId": str(m.room_id),
            "sessionId": str(m.session_id) if m.session_id else None,
            "label": m.label,
            "description": m.description,
            "x": m.x,
            "y": m.y,
            "visionRadius": m.vision_radius,
            "color": m.color,
        }
        for m in markers_rows
    ]
    images: list[dict[str, object]] = [
        {
            "id": str(i.id),
            "filename": i.filename,
            "displayOrder": i.display_order,
        }
        for i in images_rows
    ]
    return {
        "room": {"id": str(room.id), "code": room.code, "name": room.name},
        "markers": markers,
        "images": images,
        "players": manager.get_connected_players(room.code),
    }


def _marker_to_dict(m: Marker) -> dict[str, object]:
    """Serialise a Marker ORM object to a JSON-compatible dict."""
    return {
        "id": str(m.id),
        "roomId": str(m.room_id),
        "sessionId": str(m.session_id) if m.session_id else None,
        "label": m.label,
        "description": m.description,
        "x": m.x,
        "y": m.y,
        "visionRadius": m.vision_radius,
        "color": m.color,
    }


async def _handle_marker_create(
    db: AsyncSession,
    room: Room,
    client: ConnectedClient,
    payload: dict[str, object],
) -> None:
    """Create a marker and broadcast it."""
    try:
        data = MarkerCreate(**payload)
    except Exception:
        return

    session_id: uuid.UUID | None = None
    if not client.is_mj:
        try:
            session_id = uuid.UUID(client.session_id)
        except ValueError:
            return

    marker = Marker(
        room_id=room.id,
        session_id=session_id,
        label=data.label,
        description=data.description,
        x=data.x,
        y=data.y,
        color=data.color,
    )
    db.add(marker)
    await db.commit()
    await db.refresh(marker)
    await manager.broadcast(room.code, {"type": "marker_created", "data": _marker_to_dict(marker)})


async def _handle_marker_move(
    db: AsyncSession,
    room: Room,
    client: ConnectedClient,
    marker_id: str,
    payload: dict[str, object],
) -> None:
    """Move a marker and broadcast the new position."""
    try:
        data = MarkerMove(**payload)
        mid = uuid.UUID(marker_id)
    except Exception:
        return

    marker = await db.get(Marker, mid)
    if not marker or marker.room_id != room.id:
        return

    if not client.is_mj and (
        marker.session_id is None or str(marker.session_id) != client.session_id
    ):
        return

    marker.x = data.x
    marker.y = data.y
    await db.commit()
    await manager.broadcast(
        room.code,
        {"type": "marker_moved", "data": {"id": marker_id, "x": data.x, "y": data.y}},
    )


async def _handle_marker_update(
    db: AsyncSession,
    room: Room,
    client: ConnectedClient,
    marker_id: str,
    payload: dict[str, object],
) -> None:
    """Update a marker's label/description/color and broadcast."""
    try:
        data = MarkerUpdate(**payload)
        mid = uuid.UUID(marker_id)
    except Exception:
        return

    marker = await db.get(Marker, mid)
    if not marker or marker.room_id != room.id:
        return

    if not client.is_mj and (
        marker.session_id is None or str(marker.session_id) != client.session_id
    ):
        return

    if data.label is not None:
        marker.label = data.label
    if data.description is not None:
        marker.description = data.description
    if data.color is not None:
        marker.color = data.color

    await db.commit()
    await db.refresh(marker)
    await manager.broadcast(
        room.code, {"type": "marker_updated", "data": _marker_to_dict(marker)}
    )


async def _handle_marker_delete(
    db: AsyncSession,
    room: Room,
    client: ConnectedClient,
    marker_id: str,
) -> None:
    """Delete a marker (MJ only) and broadcast."""
    if not client.is_mj:
        return
    try:
        mid = uuid.UUID(marker_id)
    except ValueError:
        return

    marker = await db.get(Marker, mid)
    if not marker or marker.room_id != room.id:
        return

    await db.delete(marker)
    await db.commit()
    await manager.broadcast(
        room.code, {"type": "marker_deleted", "data": {"id": marker_id}}
    )


async def _handle_fog_update(
    db: AsyncSession,
    room: Room,
    client: ConnectedClient,
    marker_id: str,
    payload: dict[str, object],
) -> None:
    """Update a marker's vision radius (MJ only) and broadcast."""
    if not client.is_mj:
        return
    try:
        data = FogUpdate(**payload)
        mid = uuid.UUID(marker_id)
    except Exception:
        return

    marker = await db.get(Marker, mid)
    if not marker or marker.room_id != room.id:
        return

    marker.vision_radius = data.vision_radius
    await db.commit()
    await manager.broadcast(
        room.code,
        {
            "type": "fog_updated",
            "data": {"id": marker_id, "visionRadius": data.vision_radius},
        },
    )


@router.websocket("/ws/{room_code}")
async def websocket_endpoint(
    websocket: WebSocket,
    room_code: str,
    token: str,
) -> None:
    """Handle a WebSocket connection for a room."""
    async with AsyncSessionLocal() as db:
        room = (
            await db.execute(select(Room).where(Room.code == room_code))
        ).scalar_one_or_none()

        if not room:
            await websocket.close(code=4004, reason="Room not found")
            return

        is_mj = token == room.mj_token
        session_id: str
        pseudo: str

        if is_mj:
            session_id = f"mj-{room.id}"
            pseudo = "MJ"
        else:
            player = (
                await db.execute(
                    select(PlayerSession).where(
                        PlayerSession.token == token,
                        PlayerSession.room_id == room.id,
                    )
                )
            ).scalar_one_or_none()

            if not player:
                await websocket.close(code=4003, reason="Invalid token")
                return

            session_id = str(player.id)
            pseudo = player.pseudo

        client = ConnectedClient(
            websocket=websocket,
            session_id=session_id,
            pseudo=pseudo,
            is_mj=is_mj,
        )
        await manager.connect(room_code, client)

        state = await _get_room_state(db, room)
        await websocket.send_json({"type": "state", "data": state})
        await manager.broadcast(
            room_code,
            {
                "type": "user_joined",
                "data": {"sessionId": session_id, "pseudo": pseudo, "isMj": is_mj},
            },
            exclude_session_id=session_id,
        )

        try:
            while True:
                raw = await websocket.receive_json()
                msg: dict[str, object] = raw if isinstance(raw, dict) else {}
                action = str(msg.get("type", ""))
                raw_data = msg.get("data", {})
                data: dict[str, object] = raw_data if isinstance(raw_data, dict) else {}
                target_id = str(msg.get("id", ""))

                match action:
                    case "marker_create":
                        await _handle_marker_create(db, room, client, data)
                    case "marker_move":
                        await _handle_marker_move(db, room, client, target_id, data)
                    case "marker_update":
                        await _handle_marker_update(db, room, client, target_id, data)
                    case "marker_delete":
                        await _handle_marker_delete(db, room, client, target_id)
                    case "fog_update":
                        await _handle_fog_update(db, room, client, target_id, data)
                    case _:
                        pass

        except WebSocketDisconnect:
            manager.disconnect(room_code, session_id)
            await manager.broadcast(
                room_code,
                {"type": "user_left", "data": {"sessionId": session_id, "pseudo": pseudo}},
            )
