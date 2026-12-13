// The game's Supabase connection (the Arena and cloud saves), through its
// plain web API: no SDK.
//
// Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (in .env, and
// as repository variables for the web build). The key is meant to be public:
// what each player may read and write is enforced by the database's
// row-level security (see supabase/*.sql).
//
// Each device signs in anonymously once and keeps the session in AsyncStorage.
// A player can add an email and password to that account (it becomes a normal
// account, same id) and sign in with them on another device.

import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SESSION_KEY = "isekai-dragons/arena-session";

export function serverConfigured() {
  return BASE.length > 0 && KEY.length > 0;
}

export type Session = { access: string; refresh: string; expiresAt: number; userId: string; email: string | null };
let session: Session | null = null;
const listeners = new Set<() => void>();

/** Called whenever the signed-in account changes (sign-in, email added). */
export function onAccountChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

class AuthError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type AuthReply = { access_token: string; refresh_token: string; expires_in: number; user: { id: string; email?: string | null } };

async function auth(path: string, body: object): Promise<Session> {
  const res = await fetch(`${BASE}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    let msg = "";
    try {
      const j = (await res.json()) as { msg?: string; error_description?: string; message?: string };
      msg = j.msg ?? j.error_description ?? j.message ?? "";
    } catch {
      // no body
    }
    throw new AuthError(msg || `Sign-in failed (${res.status})`, res.status);
  }
  const j = (await res.json()) as AuthReply;
  return keep({ access: j.access_token, refresh: j.refresh_token, expiresAt: Date.now() + (j.expires_in - 60) * 1000, userId: j.user.id, email: j.user.email || null });
}

async function keep(s: Session) {
  const changed = !session || session.userId !== s.userId || session.email !== s.email;
  session = s;
  try {
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    // kept in memory for this run
  }
  if (changed) listeners.forEach((l) => l());
  return s;
}

// One sign-in at a time: calls made while one is in flight share it (otherwise
// each would create its own anonymous player).
let pending: Promise<Session> | null = null;

/** A signed-in session: the saved one, refreshed if stale, or a new anonymous player. */
export function signedIn(): Promise<Session> {
  if (session && session.expiresAt > Date.now()) return Promise.resolve(session);
  if (!pending) pending = restore().finally(() => (pending = null));
  return pending;
}

async function restore(): Promise<Session> {
  if (!serverConfigured()) throw new Error("Not connected to a server");
  if (!session) {
    try {
      const raw = await AsyncStorage.getItem(SESSION_KEY);
      const s = raw ? (JSON.parse(raw) as Session) : null;
      session = s ? { ...s, email: s.email ?? null } : null;
    } catch {
      session = null;
    }
  }
  if (session && session.expiresAt > Date.now()) return session;
  if (session) {
    try {
      return await auth("token?grant_type=refresh_token", { refresh_token: session.refresh });
    } catch (e) {
      // Offline or a server hiccup: try again later, never start over.
      if (!(e instanceof AuthError) || e.status >= 500) throw e;
      // The server no longer knows this session. An email account must sign in
      // again (its save is safe in the cloud); an anonymous one starts fresh.
      if (session.email) throw new Error("Please sign in again (Settings > Cloud save)");
    }
  }
  return auth("signup", {});
}

/** The signed-in account, if a session is known (no network). */
export function currentAccount(): { userId: string; email: string | null } | null {
  return session ? { userId: session.userId, email: session.email } : null;
}

/** Add an email and password to this (anonymous) account: same id, same save, now recoverable. */
export async function addEmail(email: string, password: string) {
  const s = await signedIn();
  const res = await fetch(`${BASE}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: KEY, Authorization: `Bearer ${s.access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim(), password })
  });
  const j = (await res.json().catch(() => ({}))) as { email?: string; new_email?: string; msg?: string; message?: string; error_description?: string };
  if (!res.ok) throw new Error(j.msg ?? j.message ?? j.error_description ?? `Couldn't add the email (${res.status})`);
  if (!j.email) {
    throw new Error(j.new_email ? "The server wants to email a confirmation first: turn off 'Confirm email' in Supabase (Authentication > Sign In / Providers > Email)" : "Couldn't add the email");
  }
  await keep({ ...s, email: j.email });
}

/** Sign in to an existing account with email and password (replaces this device's account). */
export async function signInWithEmail(email: string, password: string) {
  try {
    return await auth("token?grant_type=password", { email: email.trim(), password });
  } catch (e) {
    if (e instanceof AuthError && e.status === 400) throw new Error("Wrong email or password");
    throw e;
  }
}

/**
 * Delete this player's account and everything stored with it on the server
 * (supabase/delete-account.sql; Apple requires account deletion in the app),
 * then forget the session on this device.
 */
export async function deleteAccount() {
  try {
    await rest("rpc/delete_my_account", { method: "POST", body: {} });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    throw new Error(/(404)/.test(msg) ? "Account deletion isn't set up on the server yet. Please try again later." : msg || "Couldn't delete the account");
  }
  await forgetSession();
}

/** Forget this device's session (the next server call starts a new guest). */
export async function forgetSession() {
  session = null;
  try {
    await AsyncStorage.removeItem(SESSION_KEY);
  } catch {
    // gone from memory anyway
  }
  listeners.forEach((l) => l());
}

/** A call to the database's web API as the signed-in player. */
export async function rest<T>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
  const s = await signedIn();
  const res = await fetch(`${BASE}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${s.access}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {})
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body)
  });
  if (!res.ok) {
    // A database function's own message (raise exception) is meant for the player.
    let msg = `Server error (${res.status})`;
    try {
      const j = (await res.json()) as { code?: string; message?: string };
      if (j?.code === "P0001" && j.message) msg = j.message;
    } catch {
      // not JSON
    }
    throw new Error(msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}
