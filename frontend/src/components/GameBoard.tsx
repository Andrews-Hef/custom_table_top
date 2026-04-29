/**
 * The main game board: images, fog of war, and markers with pan and zoom.
 */

import {
  type MouseEvent,
  type PointerEvent,
  type WheelEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { imageFileUrl } from "../api/client";
import { WORLD_H, WORLD_W } from "../constants";
import { useRoomContext } from "../context/RoomContext";
import type { Marker } from "../types/index";
import { FogCanvas } from "./FogCanvas";
import { MarkerForm } from "./MarkerForm";
import { MarkerLayer } from "./MarkerLayer";

const MIN_SCALE = 0.1;
const MAX_SCALE = 5;

interface Transform {
  x: number;
  y: number;
  scale: number;
}

/**
 * Renders the board container with pan, zoom, fog, and marker layers.
 */
export function GameBoard() {
  const { images, markers, session } = useRoomContext();
  const containerRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState<Transform>({ x: 0, y: 0, scale: 1 });
  const panRef = useRef<{ startX: number; startY: number; tx: number; ty: number } | null>(null);
  const didPanRef = useRef(false);

  const [selectedMarker, setSelectedMarker] = useState<Marker | null>(null);
  const [createAt, setCreateAt] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const scale = Math.min(width / WORLD_W, height / WORLD_H);
    const x = (width - WORLD_W * scale) / 2;
    const y = (height - WORLD_H * scale) / 2;
    setTransform({ x, y, scale });
  }, []);

  const screenToBoard = useCallback(
    (screenX: number, screenY: number): { x: number; y: number } => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0.5, y: 0.5 };
      const localX = screenX - rect.left;
      const localY = screenY - rect.top;
      return {
        x: Math.max(0, Math.min(1, (localX - transform.x) / (WORLD_W * transform.scale))),
        y: Math.max(0, Math.min(1, (localY - transform.y) / (WORLD_H * transform.scale))),
      };
    },
    [transform],
  );

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, transform.scale * factor));
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const dx = mx - transform.x;
    const dy = my - transform.y;
    const ratio = newScale / transform.scale;
    setTransform({
      x: transform.x + dx - dx * ratio,
      y: transform.y + dy - dy * ratio,
      scale: newScale,
    });
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    didPanRef.current = false;
    panRef.current = { startX: e.clientX, startY: e.clientY, tx: transform.x, ty: transform.y };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!panRef.current) return;
    const dx = e.clientX - panRef.current.startX;
    const dy = e.clientY - panRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      didPanRef.current = true;
    }
    setTransform((t) => ({
      ...t,
      x: panRef.current!.tx + dx,
      y: panRef.current!.ty + dy,
    }));
  }

  function handlePointerUp() {
    panRef.current = null;
  }

  function handleDoubleClick(e: MouseEvent<HTMLDivElement>) {
    if (didPanRef.current) return;
    const pos = screenToBoard(e.clientX, e.clientY);
    setCreateAt(pos);
    setSelectedMarker(null);
  }

  function handleResetView() {
    const el = containerRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const scale = Math.min(width / WORLD_W, height / WORLD_H);
    setTransform({ x: (width - WORLD_W * scale) / 2, y: (height - WORLD_H * scale) / 2, scale });
  }

  const sortedImages = [...images].sort((a, b) => a.displayOrder - b.displayOrder);
  const isPanning = panRef.current !== null;

  return (
    <div
      ref={containerRef}
      className="board-container"
      style={{ cursor: isPanning ? "grabbing" : "grab" }}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={handleDoubleClick}
    >
      <div
        className="board-world"
        style={{
          width: WORLD_W,
          height: WORLD_H,
          transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
          transformOrigin: "0 0",
        }}
      >
        {sortedImages.length === 0 && (
          <div className="board-placeholder">
            {session?.isMj
              ? "Upload images in the sidebar to set up the board"
              : "Waiting for the MJ to add board images..."}
          </div>
        )}
        {sortedImages.map((img) => (
          <img
            key={img.id}
            src={imageFileUrl(img.id)}
            alt={img.filename}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: WORLD_W,
              height: WORLD_H,
              objectFit: "contain",
              userSelect: "none",
              pointerEvents: "none",
            }}
            draggable={false}
          />
        ))}

        <FogCanvas markers={markers} isMj={session?.isMj ?? false} />

        <MarkerLayer
          scale={transform.scale}
          onSelectMarker={(m) => {
            setSelectedMarker(m);
            setCreateAt(null);
          }}
        />
      </div>

      {(selectedMarker !== null || createAt !== null) && (
        <MarkerForm
          marker={selectedMarker}
          createAt={createAt}
          onClose={() => {
            setSelectedMarker(null);
            setCreateAt(null);
          }}
        />
      )}

      <div className="board-controls">
        <button type="button" onClick={handleResetView}>
          Reset view
        </button>
      </div>
    </div>
  );
}
