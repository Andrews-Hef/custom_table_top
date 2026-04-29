/**
 * Sidebar panel showing currently connected players.
 */

import { useRoomContext } from "../context/RoomContext";

/**
 * Renders the list of connected players.
 */
export function PlayerList() {
  const { players } = useRoomContext();

  return (
    <div className="player-list">
      <h3>Players ({players.length})</h3>
      <ul>
        {players.map((p) => (
          <li key={p.sessionId}>
            <span className="player-dot" style={{ background: p.isMj ? "#fff" : undefined }} />
            {p.pseudo}
            {p.isMj && <span className="badge">MJ</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
