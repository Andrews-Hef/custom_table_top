/**
 * MJ-only panel to upload and delete board images.
 */

import { type ChangeEvent, useRef, useState } from "react";
import { deleteImage, imageFileUrl, uploadImage } from "../api/client";
import { useRoomContext } from "../context/RoomContext";

/**
 * Renders the image management panel for the game master.
 */
export function ImageManager() {
  const { images, room, session } = useRoomContext();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!session?.isMj || !room) return null;

  async function handleFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0 || !room || !session?.mjToken) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadImage(room.code, session.mjToken, file);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(imageId: string) {
    if (!room || !session?.mjToken) return;
    try {
      await deleteImage(room.code, session.mjToken, imageId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const sorted = [...images].sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="image-manager">
      <h3>Board images</h3>
      <button
        type="button"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? "Uploading..." : "Upload image"}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        style={{ display: "none" }}
        onChange={handleFiles}
      />
      {error && <p className="error">{error}</p>}
      <ul className="image-list">
        {sorted.map((img) => (
          <li key={img.id}>
            <img src={imageFileUrl(img.id)} alt={img.filename} className="image-thumb" />
            <span className="image-name">{img.filename}</span>
            <button
              type="button"
              className="btn-icon btn-danger"
              onClick={() => handleDelete(img.id)}
            >
              x
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
