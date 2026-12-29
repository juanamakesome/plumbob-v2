// Shared security helpers for Cloudflare Pages Functions:
// - 256-bit random tokens + SHA-256 session hashing (DB leak never exposes live cookies)
// - HttpOnly; Secure; SameSite=Lax cookies
// - Strict Origin/Referer verification on mutating requests (CSRF defense-in-depth)
// - Safe JSON responses with Cache-Control: no-store

import type { AuthUser, Env } from "./types";

export const SESSION_COOKIE_NAME = "plumbob_session";
export const OAUTH_STATE_COOKIE_NAME = "plumbob_oauth_state";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const MAX_CLOUD_WORKSPACE_BYTES = 10 * 1024 * 1024; // 10 MB per workspace
export const MAX_WORKSPACES_PER_USER = 20;
export const MAX_SHARES_PER_USER = 20;

export function randomTokenBase64Url(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function sha256Base64Url(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(hash);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("cookie") ?? "";
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      // Ignore malformed percent-encoding instead of crashing the request
    }
  }
  return cookies;
}

export async function readBoundedRequestText(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return null;
    }
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return null;
  }
  return text;
}

export function sanitizeHttpsUrl(
  raw: string | null | undefined,
  allowedHosts: readonly string[],
): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    if (!allowedHosts.includes(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isLocalHttp(request: Request): boolean {
  const url = new URL(request.url);
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  );
}

export function buildCookie(
  name: string,
  value: string,
  request: Request,
  maxAgeSeconds: number,
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (!isLocalHttp(request)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function getExpectedOrigin(request: Request, env: Env): string {
  if (env.APP_ORIGIN) return env.APP_ORIGIN.replace(/\/+$/, "");
  return new URL(request.url).origin;
}

export function verifyCsrfOrigin(request: Request, env: Env): boolean {
  const expected = getExpectedOrigin(request, env);
  const origin = request.headers.get("origin");
  if (origin) return origin === expected;
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expected;
    } catch {
      return false;
    }
  }
  return false;
}

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export async function getAuthenticatedUser(
  request: Request,
  env: Env,
): Promise<AuthUser | null> {
  if (!env.DB) return null;
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken || rawToken.length < 20) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const row = await env.DB.prepare(
    `SELECT u.id, u.provider, u.display_name, u.avatar_url
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, nowIso)
    .first<{
      id: string;
      provider: "discord" | "google";
      display_name: string;
      avatar_url: string | null;
    }>();

  if (!row) return null;
  return {
    id: row.id,
    provider: row.provider,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

export async function createSession(
  userId: string,
  env: Env,
): Promise<string> {
  if (!env.DB) throw new Error("Database not configured");
  const rawToken = randomTokenBase64Url(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();

  // Opportunistically prune expired sessions so the sessions table stays bounded
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?")
    .bind(nowIso)
    .run();

  await env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(tokenHash, userId, expiresAt, nowIso)
    .run();

  return rawToken;
}

export async function revokeSession(request: Request, env: Env): Promise<void> {
  if (!env.DB) return;
  const cookies = parseCookies(request);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?")
    .bind(tokenHash)
    .run();
}

export function isValidSlug(slug: string): boolean {
  return /^[a-zA-Z0-9_-]{6,32}$/.test(slug);
}

export function isValidWorkspaceId(id: string): boolean {
  return /^[a-zA-Z0-9_.-]{1,128}$/.test(id);
}
