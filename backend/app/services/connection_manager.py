"""WebSocket connection manager for per-room broadcasting."""

from dataclasses import dataclass

from fastapi import WebSocket


@dataclass
class ConnectedClient:
    """Represents one connected WebSocket client."""

    websocket: WebSocket
    session_id: str
    pseudo: str
    is_mj: bool


class ConnectionManager:
    """Manages all active WebSocket connections grouped by room code."""

    def __init__(self) -> None:
        """Initialize with an empty room map."""
        self._rooms: dict[str, list[ConnectedClient]] = {}

    async def connect(self, room_code: str, client: ConnectedClient) -> None:
        """Accept the WebSocket and register the client in the room."""
        await client.websocket.accept()
        self._rooms.setdefault(room_code, []).append(client)

    def disconnect(self, room_code: str, session_id: str) -> None:
        """Remove a client from the room."""
        clients = self._rooms.get(room_code, [])
        self._rooms[room_code] = [c for c in clients if c.session_id != session_id]
        if not self._rooms.get(room_code):
            self._rooms.pop(room_code, None)

    def get_clients(self, room_code: str) -> list[ConnectedClient]:
        """Return all connected clients in a room."""
        return list(self._rooms.get(room_code, []))

    def get_connected_players(self, room_code: str) -> list[dict[str, str | bool]]:
        """Return a serialisable list of connected clients."""
        return [
            {"sessionId": c.session_id, "pseudo": c.pseudo, "isMj": c.is_mj}
            for c in self.get_clients(room_code)
        ]

    async def broadcast(
        self,
        room_code: str,
        message: dict[str, object],
        exclude_session_id: str | None = None,
    ) -> None:
        """Send a JSON message to all clients in the room, optionally excluding one."""
        clients = self.get_clients(room_code)
        dead: list[str] = []

        for client in clients:
            if exclude_session_id and client.session_id == exclude_session_id:
                continue
            try:
                await client.websocket.send_json(message)
            except Exception:
                dead.append(client.session_id)

        for sid in dead:
            self.disconnect(room_code, sid)

    async def send_to(self, room_code: str, session_id: str, message: dict[str, object]) -> None:
        """Send a JSON message to one specific client."""
        for client in self.get_clients(room_code):
            if client.session_id == session_id:
                try:
                    await client.websocket.send_json(message)
                except Exception:
                    self.disconnect(room_code, session_id)
                break


manager = ConnectionManager()
