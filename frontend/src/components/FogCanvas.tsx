/**
 * Canvas overlay that renders the fog of war.
 * Players see full fog with cut-out vision circles.
 * The MJ sees everything with highlighted vision zones.
 */

import { useEffect, useRef } from "react";
import { WORLD_H, WORLD_W } from "../constants";
import type { Marker } from "../types/index";

interface FogCanvasProps {
  markers: Marker[];
  isMj: boolean;
}

/**
 * @param markers - All markers in the room.
 * @param isMj - Whether the current user is the game master.
 */
export function FogCanvas({ markers, isMj }: FogCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, WORLD_W, WORLD_H);

    if (isMj) {
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      for (const marker of markers) {
        if (marker.visionRadius <= 0) continue;
        const cx = marker.x * WORLD_W;
        const cy = marker.y * WORLD_H;
        const r = marker.visionRadius * WORLD_W;
        ctx.strokeStyle = "rgba(255,220,0,0.6)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = "rgba(0,0,0,0.88)";
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      const visibleMarkers = markers.filter((m) => m.visionRadius > 0);
      if (visibleMarkers.length === 0) return;

      ctx.globalCompositeOperation = "destination-out";
      for (const marker of visibleMarkers) {
        const cx = marker.x * WORLD_W;
        const cy = marker.y * WORLD_H;
        const r = marker.visionRadius * WORLD_W;
        const gradient = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
        gradient.addColorStop(0, "rgba(0,0,0,1)");
        gradient.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }
  }, [markers, isMj]);

  return (
    <canvas
      ref={canvasRef}
      width={WORLD_W}
      height={WORLD_H}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: `${WORLD_W}px`,
        height: `${WORLD_H}px`,
        pointerEvents: "none",
      }}
    />
  );
}
