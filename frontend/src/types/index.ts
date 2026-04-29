/** Domain types shared across the frontend. */

export interface Room {
  id: string;
  code: string;
  name: string;
}

export interface RoomImage {
  id: string;
  filename: string;
  displayOrder: number;
}

export interface Marker {
  id: string;
  roomId: string;
  sessionId: string | null;
  label: string;
  description: string;
  x: number;
  y: number;
  visionRadius: number;
  color: string;
}

export interface ConnectedPlayer {
  sessionId: string;
  pseudo: string;
  isMj: boolean;
}

export interface UserSession {
  sessionId: string;
  pseudo: string;
  token: string;
  color: string;
  isMj: boolean;
  mjToken: string | null;
}

export interface RoomState {
  room: Room | null;
  markers: Marker[];
  images: RoomImage[];
  players: ConnectedPlayer[];
  session: UserSession | null;
  isConnected: boolean;
}

// --- WebSocket message types (server → client) ---

export type ServerMessageType =
  | "state"
  | "marker_created"
  | "marker_updated"
  | "marker_moved"
  | "marker_deleted"
  | "image_added"
  | "image_deleted"
  | "image_reordered"
  | "user_joined"
  | "user_left";

export interface ServerMessage {
  type: ServerMessageType;
  data: unknown;
}

// --- WebSocket message types (client → server) ---

export interface WsMarkerCreate {
  type: "marker_create";
  data: {
    label: string;
    description: string;
    x: number;
    y: number;
    color: string;
  };
}

export interface WsMarkerMove {
  type: "marker_move";
  id: string;
  data: { x: number; y: number };
}

export interface WsMarkerUpdate {
  type: "marker_update";
  id: string;
  data: { label?: string; description?: string; color?: string };
}

export interface WsMarkerDelete {
  type: "marker_delete";
  id: string;
}

export interface WsFogUpdate {
  type: "fog_update";
  id: string;
  data: { vision_radius: number };
}

export type ClientMessage =
  | WsMarkerCreate
  | WsMarkerMove
  | WsMarkerUpdate
  | WsMarkerDelete
  | WsFogUpdate;
