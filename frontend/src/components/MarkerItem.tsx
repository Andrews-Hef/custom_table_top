/**
 * A single draggable marker on the game board.
 */

import { type PointerEvent, useState } from "react";
import { WORLD_H, WORLD_W } from "../constants";
import type { Marker, UserSession } from "../types/index";

interface MarkerItemProps {
  marker: Marker;
  session: UserSession;
  scale: number;
  onMove: (id: string, x: number, y: number) => void;
  onSelect: (marker: Marker) => void;
}

/**
 * @param marker - The marker data to display.
 * @param session - Current user session (determines drag permission).
 * @param scale - Current world zoom scale, used to convert pointer delta.
 * @param onMove - Called with final board coordinates after drag.
 * @param onSelect - Called when the marker is clicked without dragging.
 */
export function MarkerItem({ marker, session, scale, onMove, onSelect }: MarkerItemProps) {
  const [dragging, setDragging] = useState(false);
  const [startPos, setStartPos] = useState({ px: 0, py: 0, mx: 0, my: 0 });
  const [localPos, setLocalPos] = useState({ x: marker.x, y: marker.y });

  const canDrag = session.isMj || marker.sessionId === session.sessionId;

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!canDrag) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    setStartPos({ px: e.clientX, py: e.clientY, mx: marker.x, my: marker.y });
    setLocalPos({ x: marker.x, y: marker.y });
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    e.stopPropagation();
    const dx = (e.clientX - startPos.px) / (WORLD_W * scale);
    const dy = (e.clientY - startPos.py) / (WORLD_H * scale);
    setLocalPos({
      x: Math.max(0, Math.min(1, startPos.mx + dx)),
      y: Math.max(0, Math.min(1, startPos.my + dy)),
    });
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    e.stopPropagation();
    setDragging(false);
    const dx = (e.clientX - startPos.px) / (WORLD_W * scale);
    const dy = (e.clientY - startPos.py) / (WORLD_H * scale);
    const moved = Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002;
    if (moved) {
      const nx = Math.max(0, Math.min(1, startPos.mx + dx));
      const ny = Math.max(0, Math.min(1, startPos.my + dy));
      onMove(marker.id, nx, ny);
    } else {
      onSelect(marker);
    }
  }

  const displayX = (dragging ? localPos.x : marker.x) * WORLD_W;
  const displayY = (dragging ? localPos.y : marker.y) * WORLD_H;

  return (
    <div
      style={{
        position: "absolute",
        left: displayX,
        top: displayY,
        transform: "translate(-50%, -100%)",
        cursor: canDrag ? (dragging ? "grabbing" : "grab") : "default",
        userSelect: "none",
        touchAction: "none",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div
        style={{
          width: 12,
          height: 12,
          borderRadius: "50%",
          background: marker.color,
          border: "2px solid rgba(255,255,255,0.8)",
          boxShadow: "0 1px 4px rgba(0,0,0,0.6)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: "110%",
          left: "50%",
          transform: "translateX(-50%)",
          background: "rgba(0,0,0,0.75)",
          color: "#fff",
          fontSize: 11,
          padding: "1px 4px",
          borderRadius: 3,
          whiteSpace: "nowrap",
          pointerEvents: "none",
        }}
      >
        {marker.label}
      </div>
    </div>
  );
}
