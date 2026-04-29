/** HTTP API client functions. */

const BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

/**
 * Create a new room.
 * @param name - Room display name.
 */
export async function createRoom(
  name: string,
): Promise<{ id: string; code: string; name: string; mj_token: string }> {
  return request("/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
}

/**
 * Fetch room info by code.
 * @param code - 6-character room code.
 */
export async function getRoom(code: string): Promise<{ id: string; code: string; name: string }> {
  return request(`/rooms/${code}`);
}

/**
 * Join a room as a player.
 * @param code - Room code.
 * @param pseudo - Player display name.
 * @param token - Existing token for reconnect (optional).
 */
export async function joinRoom(
  code: string,
  pseudo: string,
  token?: string,
): Promise<{ session_id: string; pseudo: string; token: string; color: string }> {
  return request(`/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pseudo, token }),
  });
}

/**
 * Upload an image to the board. The new image is broadcast via WebSocket.
 * @param code - Room code.
 * @param mjToken - MJ authentication token.
 * @param file - Image file to upload.
 */
export async function uploadImage(
  code: string,
  mjToken: string,
  file: File,
): Promise<void> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${BASE}/rooms/${code}/images?mj_token=${encodeURIComponent(mjToken)}`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { detail?: string }).detail ?? `HTTP ${res.status}`);
  }
}

/**
 * Delete an image from the board.
 * @param code - Room code.
 * @param mjToken - MJ authentication token.
 * @param imageId - Image UUID to delete.
 */
export async function deleteImage(
  code: string,
  mjToken: string,
  imageId: string,
): Promise<void> {
  const res = await fetch(
    `${BASE}/rooms/${code}/images/${imageId}?mj_token=${encodeURIComponent(mjToken)}`,
    { method: "DELETE" },
  );
  if (!res.ok && res.status !== 204) {
    throw new Error(`HTTP ${res.status}`);
  }
}

/**
 * Return the URL to stream an image file.
 * @param imageId - Image UUID.
 */
export function imageFileUrl(imageId: string): string {
  return `${BASE}/images/${imageId}/file`;
}
