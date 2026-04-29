/**
 * Right-hand sidebar: room info, player list, image manager, and marker creation trigger.
 */

import { useRoomContext } from "../context/RoomContext";
import { ImageManager } from "./ImageManager";
import { PlayerList } from "./PlayerList";

interface SidebarProps {
  onAddMarker: () => void;
}

/**
 * @param onAddMarker - Called when the user requests a new marker placement.
 */
export function Sidebar({ onAddMarker }: SidebarProps) {
  const { room, session, isConnected } = useRoomContext();

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="room-info">
          <h2>{room?.name ?? "..."}</h2>
          {room && (
            <p className="room-code">
              Code: <strong>{room.code}</strong>
            </p>
          )}
          <p className="connection-status">{isConnected ? "Connected" : "Reconnecting..."}</p>
        </div>

        <button type="button" className="btn-primary" onClick={onAddMarker}>
          Add marker
        </button>
      </div>

      <PlayerList />
      {session?.isMj && <ImageManager />}
    </aside>
  );
}
