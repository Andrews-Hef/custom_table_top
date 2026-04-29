/**
 * Room context: holds all real-time room state and the WebSocket connection.
 */

import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from "react";
import type {
  ClientMessage,
  ConnectedPlayer,
  Marker,
  RoomImage,
  RoomState,
  ServerMessage,
  UserSession,
} from "../types/index";

// --- Reducer ---

type Action =
  | { type: "STATE_LOADED"; payload: Omit<RoomState, "session" | "isConnected"> }
  | { type: "MARKER_CREATED"; payload: Marker }
  | { type: "MARKER_UPDATED"; payload: Marker }
  | { type: "MARKER_MOVED"; payload: { id: string; x: number; y: number } }
  | { type: "MARKER_DELETED"; payload: { id: string } }
  | { type: "IMAGE_ADDED"; payload: RoomImage }
  | { type: "IMAGE_DELETED"; payload: { id: string } }
  | {
      type: "IMAGE_REORDERED";
      payload: { id: string; displayOrder: number }[];
    }
  | { type: "USER_JOINED"; payload: ConnectedPlayer }
  | { type: "USER_LEFT"; payload: { sessionId: string } }
  | { type: "SET_SESSION"; payload: UserSession }
  | { type: "SET_CONNECTED"; payload: boolean };

function reducer(state: RoomState, action: Action): RoomState {
  switch (action.type) {
    case "STATE_LOADED":
      return { ...state, ...action.payload };
    case "MARKER_CREATED":
      return { ...state, markers: [...state.markers, action.payload] };
    case "MARKER_UPDATED":
      return {
        ...state,
        markers: state.markers.map((m) =>
          m.id === action.payload.id ? action.payload : m,
        ),
      };
    case "MARKER_MOVED":
      return {
        ...state,
        markers: state.markers.map((m) =>
          m.id === action.payload.id
            ? { ...m, x: action.payload.x, y: action.payload.y }
            : m,
        ),
      };
    case "MARKER_DELETED":
      return {
        ...state,
        markers: state.markers.filter((m) => m.id !== action.payload.id),
      };
    case "IMAGE_ADDED":
      return { ...state, images: [...state.images, action.payload] };
    case "IMAGE_DELETED":
      return {
        ...state,
        images: state.images.filter((i) => i.id !== action.payload.id),
      };
    case "IMAGE_REORDERED": {
      const orderMap = new Map(action.payload.map((i) => [i.id, i.displayOrder]));
      return {
        ...state,
        images: [...state.images]
          .map((i) => ({ ...i, displayOrder: orderMap.get(i.id) ?? i.displayOrder }))
          .sort((a, b) => a.displayOrder - b.displayOrder),
      };
    }
    case "USER_JOINED":
      if (state.players.some((p) => p.sessionId === action.payload.sessionId)) {
        return state;
      }
      return { ...state, players: [...state.players, action.payload] };
    case "USER_LEFT":
      return {
        ...state,
        players: state.players.filter((p) => p.sessionId !== action.payload.sessionId),
      };
    case "SET_SESSION":
      return { ...state, session: action.payload };
    case "SET_CONNECTED":
      return { ...state, isConnected: action.payload };
    default:
      return state;
  }
}

const INITIAL_STATE: RoomState = {
  room: null,
  markers: [],
  images: [],
  players: [],
  session: null,
  isConnected: false,
};

// --- Context ---

interface RoomContextValue extends RoomState {
  /** Connect the WebSocket for the given room and token. */
  connect: (roomCode: string, token: string) => void;
  /** Send a typed message over the WebSocket. */
  sendMessage: (msg: ClientMessage) => void;
  /** Set the current user session info. */
  setSession: (session: UserSession) => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

// --- Provider ---

/** @param children - React subtree that can access room state. */
export function RoomProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const paramsRef = useRef<{ roomCode: string; token: string } | null>(null);

  const handleMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case "state":
        dispatch({ type: "STATE_LOADED", payload: msg.data as RoomState });
        break;
      case "marker_created":
        dispatch({ type: "MARKER_CREATED", payload: msg.data as Marker });
        break;
      case "marker_updated":
        dispatch({ type: "MARKER_UPDATED", payload: msg.data as Marker });
        break;
      case "marker_moved":
        dispatch({
          type: "MARKER_MOVED",
          payload: msg.data as { id: string; x: number; y: number },
        });
        break;
      case "marker_deleted":
        dispatch({ type: "MARKER_DELETED", payload: msg.data as { id: string } });
        break;
      case "image_added":
        dispatch({ type: "IMAGE_ADDED", payload: msg.data as RoomImage });
        break;
      case "image_deleted":
        dispatch({ type: "IMAGE_DELETED", payload: msg.data as { id: string } });
        break;
      case "image_reordered":
        dispatch({
          type: "IMAGE_REORDERED",
          payload: msg.data as { id: string; displayOrder: number }[],
        });
        break;
      case "user_joined":
        dispatch({ type: "USER_JOINED", payload: msg.data as ConnectedPlayer });
        break;
      case "user_left":
        dispatch({ type: "USER_LEFT", payload: msg.data as { sessionId: string } });
        break;
    }
  }, []);

  const connect = useCallback(
    (roomCode: string, token: string) => {
      paramsRef.current = { roomCode, token };
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${protocol}//${window.location.host}/ws/${roomCode}?token=${token}`;
      const ws = new WebSocket(url);

      ws.onopen = () => dispatch({ type: "SET_CONNECTED", payload: true });
      ws.onclose = () => {
        dispatch({ type: "SET_CONNECTED", payload: false });
        reconnectRef.current = setTimeout(() => {
          if (paramsRef.current) {
            connect(paramsRef.current.roomCode, paramsRef.current.token);
          }
        }, 2000);
      };
      ws.onmessage = (event: MessageEvent<string>) => {
        const msg = JSON.parse(event.data) as ServerMessage;
        handleMessage(msg);
      };

      wsRef.current = ws;
    },
    [handleMessage],
  );

  useEffect(() => {
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, []);

  const sendMessage = useCallback((msg: ClientMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const setSession = useCallback((session: UserSession) => {
    dispatch({ type: "SET_SESSION", payload: session });
  }, []);

  return (
    <RoomContext.Provider value={{ ...state, connect, sendMessage, setSession }}>
      {children}
    </RoomContext.Provider>
  );
}

/**
 * Access the room context. Must be used inside RoomProvider.
 */
export function useRoomContext(): RoomContextValue {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error("useRoomContext must be used within RoomProvider");
  return ctx;
}
