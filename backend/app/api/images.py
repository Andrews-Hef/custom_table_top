"""REST endpoints for image upload, retrieval and management."""

import uuid
from pathlib import Path

import aiofiles
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.config import get_settings
from app.models.image import RoomImage
from app.models.room import Room
from app.schemas.image import ImageReorderRequest, RoomImageResponse
from app.services.connection_manager import manager

router = APIRouter(prefix="/api", tags=["images"])

_ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


def _get_upload_dir(room_id: uuid.UUID) -> Path:
    """Return the upload directory for a room, creating it if needed."""
    settings = get_settings()
    path = Path(settings.upload_dir) / str(room_id)
    path.mkdir(parents=True, exist_ok=True)
    return path


async def _require_room(code: str, db: AsyncSession) -> Room:
    """Return the room or raise 404."""
    room = (await db.execute(select(Room).where(Room.code == code))).scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    return room


def _validate_mj(token: str | None, room: Room) -> None:
    """Raise 403 if the token does not match the room MJ token."""
    if token != room.mj_token:
        raise HTTPException(status_code=403, detail="MJ token required")


@router.post("/rooms/{code}/images", response_model=RoomImageResponse, status_code=201)
async def upload_image(
    code: str,
    file: UploadFile,
    mj_token: str,
    db: AsyncSession = Depends(get_db),
) -> RoomImageResponse:
    """Upload an image to the board (MJ only)."""
    settings = get_settings()
    room = await _require_room(code, db)
    _validate_mj(mj_token, room)

    if file.content_type not in _ALLOWED_CONTENT_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported image type")

    suffix = Path(file.filename or "image.png").suffix.lower()
    if suffix not in _ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported file extension")

    content = await file.read()
    if len(content) > settings.max_upload_size:
        raise HTTPException(status_code=413, detail="File too large")

    stored_name = f"{uuid.uuid4()}{suffix}"
    upload_dir = _get_upload_dir(room.id)
    stored_path = upload_dir / stored_name

    async with aiofiles.open(stored_path, "wb") as f:
        await f.write(content)

    existing_count = len(
        (
            await db.execute(select(RoomImage).where(RoomImage.room_id == room.id))
        )
        .scalars()
        .all()
    )

    image = RoomImage(
        room_id=room.id,
        filename=file.filename or stored_name,
        stored_path=str(stored_path),
        display_order=existing_count,
    )
    db.add(image)
    await db.commit()
    await db.refresh(image)

    await manager.broadcast(
        code,
        {
            "type": "image_added",
            "data": {
                "id": str(image.id),
                "filename": image.filename,
                "displayOrder": image.display_order,
            },
        },
    )
    return RoomImageResponse.model_validate(image)


@router.get("/images/{image_id}/file")
async def serve_image(
    image_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    """Serve an image file by ID."""
    image = await db.get(RoomImage, image_id)
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")
    path = Path(image.stored_path)
    if not path.exists():
        raise HTTPException(status_code=404, detail="Image file not found")
    return FileResponse(path, filename=image.filename)


@router.delete("/rooms/{code}/images/{image_id}", status_code=204)
async def delete_image(
    code: str,
    image_id: uuid.UUID,
    mj_token: str,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete an image from the board (MJ only)."""
    room = await _require_room(code, db)
    _validate_mj(mj_token, room)

    image = await db.get(RoomImage, image_id)
    if not image or image.room_id != room.id:
        raise HTTPException(status_code=404, detail="Image not found")

    path = Path(image.stored_path)
    if path.exists():
        path.unlink()

    await db.delete(image)
    await db.commit()

    await manager.broadcast(
        code,
        {"type": "image_deleted", "data": {"id": str(image_id)}},
    )


@router.patch("/rooms/{code}/images/order", status_code=204)
async def reorder_images(
    code: str,
    body: ImageReorderRequest,
    mj_token: str,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Reorder images on the board (MJ only)."""
    room = await _require_room(code, db)
    _validate_mj(mj_token, room)

    for item in body.items:
        image = await db.get(RoomImage, item.id)
        if image and image.room_id == room.id:
            image.display_order = item.display_order

    await db.commit()
    payload = [{"id": str(i.id), "displayOrder": i.display_order} for i in body.items]
    await manager.broadcast(code, {"type": "image_reordered", "data": payload})
