/**
 * Modal form to create or edit a marker.
 */

import { type FormEvent, useEffect, useState } from "react";
import { useRoomContext } from "../context/RoomContext";
import type { Marker } from "../types/index";

interface MarkerFormProps {
  /** Existing marker to edit, or null to create at the given position. */
  marker: Marker | null;
  /** Board coordinates for new marker placement (0-1). */
  createAt: { x: number; y: number } | null;
  onClose: () => void;
}

/**
 * @param marker - Marker to edit, or null when creating.
 * @param createAt - Position for new marker.
 * @param onClose - Called when the form is dismissed.
 */
export function MarkerForm({ marker, createAt, onClose }: MarkerFormProps) {
  const { sendMessage, session } = useRoomContext();
  const [label, setLabel] = useState(marker?.label ?? "");
  const [description, setDescription] = useState(marker?.description ?? "");
  const [color, setColor] = useState(marker?.color ?? session?.color ?? "#ffffff");
  const [visionRadius, setVisionRadius] = useState(
    marker ? Math.round(marker.visionRadius * 100) : 0,
  );

  useEffect(() => {
    setLabel(marker?.label ?? "");
    setDescription(marker?.description ?? "");
    setColor(marker?.color ?? session?.color ?? "#ffffff");
    setVisionRadius(marker ? Math.round(marker.visionRadius * 100) : 0);
  }, [marker, session?.color]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (marker) {
      sendMessage({
        type: "marker_update",
        id: marker.id,
        data: { label, description, color },
      });
      if (session?.isMj) {
        sendMessage({
          type: "fog_update",
          id: marker.id,
          data: { vision_radius: visionRadius / 100 },
        });
      }
    } else if (createAt) {
      sendMessage({
        type: "marker_create",
        data: { label, description, x: createAt.x, y: createAt.y, color },
      });
    }
    onClose();
  }

  function handleDelete() {
    if (!marker || !session?.isMj) return;
    sendMessage({ type: "marker_delete", id: marker.id });
    onClose();
  }

  const isOwner = session?.isMj || marker?.sessionId === session?.sessionId;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{marker ? "Edit marker" : "New marker"}</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Label
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={100}
              required
              disabled={!isOwner}
            />
          </label>
          <label>
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={4}
              disabled={!isOwner}
            />
          </label>
          <label>
            Color
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              disabled={!isOwner}
            />
          </label>
          {session?.isMj && (
            <label>
              Vision radius ({visionRadius}%)
              <input
                type="range"
                min={0}
                max={40}
                value={visionRadius}
                onChange={(e) => setVisionRadius(Number(e.target.value))}
              />
            </label>
          )}
          <div className="modal-actions">
            {isOwner && <button type="submit">{marker ? "Save" : "Place"}</button>}
            {marker && session?.isMj && (
              <button type="button" className="btn-danger" onClick={handleDelete}>
                Delete
              </button>
            )}
            <button type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
