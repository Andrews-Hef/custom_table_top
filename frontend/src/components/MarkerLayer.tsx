/**
 * Transparent overlay that renders all markers on top of the board images.
 */

import { WORLD_H, WORLD_W } from "../constants";
import { useRoomContext } from "../context/RoomContext";
import type { Marker } from "../types/index";
import { MarkerItem } from "./MarkerItem";

interface MarkerLayerProps {
  scale: number;
  onSelectMarker: (marker: Marker) => void;
}

/**
 * @param scale - Current world zoom level.
 * @param onSelectMarker - Called when a marker is clicked.
 */
export function MarkerLayer({ scale, onSelectMarker }: MarkerLayerProps) {
  const { markers, session, sendMessage } = useRoomContext();

  if (!session) return null;

  function handleMove(id: string, x: number, y: number) {
    sendMessage({ type: "marker_move", id, data: { x, y } });
  }

  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: WORLD_W,
        height: WORLD_H,
        pointerEvents: "none",
      }}
    >
      {markers.map((marker) => (
        <div key={marker.id} style={{ pointerEvents: "all" }}>
          <MarkerItem
            marker={marker}
            session={session}
            scale={scale}
            onMove={handleMove}
            onSelect={onSelectMarker}
          />
        </div>
      ))}
    </div>
  );
}
