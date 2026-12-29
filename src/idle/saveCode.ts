// Save codes: the whole save as one copyable line, for backups and moving to
// another phone. Format: "IDRG1-" + base64(JSON) + "-" + checksum. The checksum
// catches a code that was cut short or mistyped; parseSave then checks the
// contents the same way a save from this device is checked.

import type { IdleState } from "./idleState";
import { parseSave } from "./idleStorage";

const PREFIX = "IDRG1-";

/** FNV-1a, 32-bit, as 8 hex digits. Not security: only spots damaged codes. */
function checksum(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// base64 of UTF-8 text (btoa itself only takes Latin-1).
function toBase64(text: string) {
  return btoa(unescape(encodeURIComponent(text)));
}
function fromBase64(b64: string) {
  return decodeURIComponent(escape(atob(b64)));
}

export function encodeSave(state: IdleState) {
  const body = toBase64(JSON.stringify({ ...state, lastSeenAt: Date.now() }));
  return `${PREFIX}${body}-${checksum(body)}`;
}

export type DecodeResult = { ok: true; state: IdleState } | { ok: false; error: string };

export function decodeSave(code: string): DecodeResult {
  // Pasting can add spaces or line breaks; none are part of a code.
  const clean = code.replace(/\s+/g, "");
  if (!clean.startsWith(PREFIX)) return { ok: false, error: "That isn't a Reborn as a Dragon save code." };
  const rest = clean.slice(PREFIX.length);
  const dash = rest.lastIndexOf("-");
  if (dash < 0) return { ok: false, error: "This code looks incomplete. Copy the whole code and try again." };
  const body = rest.slice(0, dash);
  if (checksum(body) !== rest.slice(dash + 1)) {
    return { ok: false, error: "This code is damaged or cut short. Copy the whole code and try again." };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64(body));
  } catch {
    return { ok: false, error: "This code is damaged. Copy the whole code and try again." };
  }
  const state = parseSave(raw);
  if (!state) return { ok: false, error: "This save couldn't be read. It may come from a newer version of the game." };
  return { ok: true, state };
}
