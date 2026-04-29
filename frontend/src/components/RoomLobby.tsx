/**
 * Entry screen: create a room (MJ) or join an existing room (player).
 */

import { type FormEvent, useState } from "react";
import { createRoom, getRoom, joinRoom } from "../api/client";
import { useRoomContext } from "../context/RoomContext";
import type { UserSession } from "../types/index";

const LS_SESSION_KEY = "jdr_session";

interface StoredSession {
  roomCode: string;
  token: string;
  pseudo: string;
  color: string;
  sessionId: string;
  isMj: boolean;
  mjToken: string | null;
}

function loadStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(LS_SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function saveSession(s: StoredSession): void {
  localStorage.setItem(LS_SESSION_KEY, JSON.stringify(s));
}

/** @param onEnter - Called when a session is successfully established. */
export function RoomLobby({ onEnter }: { onEnter: () => void }) {
  const { connect, setSession } = useRoomContext();
  const [tab, setTab] = useState<"create" | "join">("join");
  const [roomName, setRoomName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [pseudo, setPseudo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const room = await createRoom(roomName.trim());
      const session: UserSession = {
        sessionId: `mj-${room.id}`,
        pseudo: "MJ",
        token: room.mj_token,
        color: "#ffffff",
        isMj: true,
        mjToken: room.mj_token,
      };
      const stored: StoredSession = {
        roomCode: room.code,
        token: room.mj_token,
        pseudo: "MJ",
        color: "#ffffff",
        sessionId: session.sessionId,
        isMj: true,
        mjToken: room.mj_token,
      };
      saveSession(stored);
      setSession(session);
      connect(room.code, room.mj_token);
      onEnter();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const code = roomCode.trim().toUpperCase();
    try {
      await getRoom(code);
      const stored = loadStoredSession();
      const existingToken = stored?.roomCode === code ? stored.token : undefined;

      const joined = await joinRoom(code, pseudo.trim(), existingToken);
      const session: UserSession = {
        sessionId: joined.session_id,
        pseudo: joined.pseudo,
        token: joined.token,
        color: joined.color,
        isMj: false,
        mjToken: null,
      };
      const toStore: StoredSession = {
        roomCode: code,
        token: joined.token,
        pseudo: joined.pseudo,
        color: joined.color,
        sessionId: joined.session_id,
        isMj: false,
        mjToken: null,
      };
      saveSession(toStore);
      setSession(session);
      connect(code, joined.token);
      onEnter();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="lobby">
      <h1 className="lobby-title">JDR Tabletop</h1>
      <div className="lobby-tabs">
        <button
          type="button"
          className={tab === "join" ? "tab active" : "tab"}
          onClick={() => setTab("join")}
        >
          Join room
        </button>
        <button
          type="button"
          className={tab === "create" ? "tab active" : "tab"}
          onClick={() => setTab("create")}
        >
          Create room (MJ)
        </button>
      </div>

      {tab === "join" ? (
        <form className="lobby-form" onSubmit={handleJoin}>
          <label>
            Room code
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="ABCD12"
              maxLength={6}
              required
            />
          </label>
          <label>
            Pseudo
            <input
              value={pseudo}
              onChange={(e) => setPseudo(e.target.value)}
              placeholder="Aragorn"
              maxLength={50}
              required
            />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Joining..." : "Join"}
          </button>
        </form>
      ) : (
        <form className="lobby-form" onSubmit={handleCreate}>
          <label>
            Room name
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="The Lost Mine"
              maxLength={100}
              required
            />
          </label>
          <button type="submit" disabled={loading}>
            {loading ? "Creating..." : "Create room"}
          </button>
        </form>
      )}

      {error && <p className="lobby-error">{error}</p>}
    </div>
  );
}
