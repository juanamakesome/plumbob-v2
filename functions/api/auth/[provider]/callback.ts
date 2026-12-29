// Completes Discord or Google OAuth 2.0 callback, verifies state + PKCE,
// upserts user in D1, issues hashed HttpOnly session cookie, and redirects home.

import {
  buildCookie,
  createSession,
  getExpectedOrigin,
  OAUTH_STATE_COOKIE_NAME,
  parseCookies,
  randomTokenBase64Url,
  sanitizeHttpsUrl,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "../../../_lib/security";
import type { PagesContext } from "../../../_lib/types";

interface OAuthStatePayload {
  provider: string;
  state: string;
  codeVerifier: string;
}

function redirectError(origin: string, request: Request, code: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${origin}/?auth_error=${encodeURIComponent(code)}`,
      "Cache-Control": "no-store",
      "Set-Cookie": buildCookie(OAUTH_STATE_COOKIE_NAME, "", request, 0),
    },
  });
}

export async function onRequestGet(
  ctx: PagesContext<{ provider: string }>,
): Promise<Response> {
  const provider = ctx.params.provider;
  const origin = getExpectedOrigin(ctx.request, ctx.env);

  if ((provider !== "discord" && provider !== "google") || !ctx.env.DB) {
    return redirectError(origin, ctx.request, "unavailable");
  }

  const url = new URL(ctx.request.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  if (!code || !returnedState) {
    return redirectError(origin, ctx.request, "missing_code");
  }

  const cookies = parseCookies(ctx.request);
  const rawStateCookie = cookies[OAUTH_STATE_COOKIE_NAME];
  if (!rawStateCookie) {
    return redirectError(origin, ctx.request, "missing_state");
  }

  let saved: OAuthStatePayload;
  try {
    saved = JSON.parse(rawStateCookie) as OAuthStatePayload;
  } catch {
    return redirectError(origin, ctx.request, "invalid_state");
  }

  if (saved.provider !== provider || saved.state !== returnedState || !saved.codeVerifier) {
    return redirectError(origin, ctx.request, "state_mismatch");
  }

  const redirectUri = `${origin}/api/auth/${provider}/callback`;
  let providerUserId = "";
  let displayName = "";
  let avatarUrl: string | null = null;

  try {
    if (provider === "discord") {
      if (!ctx.env.DISCORD_CLIENT_ID || !ctx.env.DISCORD_CLIENT_SECRET) {
        return redirectError(origin, ctx.request, "not_configured");
      }
      const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: ctx.env.DISCORD_CLIENT_ID,
          client_secret: ctx.env.DISCORD_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          code_verifier: saved.codeVerifier,
        }),
      });
      if (!tokenRes.ok) return redirectError(origin, ctx.request, "token_exchange");
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) return redirectError(origin, ctx.request, "token_missing");

      const userRes = await fetch("https://discord.com/api/users/@me", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userRes.ok) return redirectError(origin, ctx.request, "profile_fetch");
      const profile = (await userRes.json()) as {
        id: string;
        username: string;
        global_name?: string | null;
        avatar?: string | null;
      };
      providerUserId = profile.id;
      displayName = (profile.global_name || profile.username || "Simmer").slice(0, 80);
      avatarUrl = profile.avatar
        ? sanitizeHttpsUrl(
            `https://cdn.discordapp.com/avatars/${encodeURIComponent(profile.id)}/${encodeURIComponent(profile.avatar)}.png?size=64`,
            ["cdn.discordapp.com"],
          )
        : null;
    } else {
      if (!ctx.env.GOOGLE_CLIENT_ID || !ctx.env.GOOGLE_CLIENT_SECRET) {
        return redirectError(origin, ctx.request, "not_configured");
      }
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: ctx.env.GOOGLE_CLIENT_ID,
          client_secret: ctx.env.GOOGLE_CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          code_verifier: saved.codeVerifier,
        }),
      });
      if (!tokenRes.ok) return redirectError(origin, ctx.request, "token_exchange");
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      if (!tokenJson.access_token) return redirectError(origin, ctx.request, "token_missing");

      const userRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userRes.ok) return redirectError(origin, ctx.request, "profile_fetch");
      const profile = (await userRes.json()) as {
        sub: string;
        name?: string;
        picture?: string;
      };
      providerUserId = profile.sub;
      displayName = (profile.name || "Simmer").slice(0, 80);
      avatarUrl = sanitizeHttpsUrl(profile.picture, ["lh3.googleusercontent.com"]);
    }
  } catch {
    return redirectError(origin, ctx.request, "oauth_error");
  }

  if (!providerUserId) {
    return redirectError(origin, ctx.request, "profile_empty");
  }

  const now = new Date().toISOString();
  const existing = await ctx.env.DB.prepare(
    "SELECT id FROM users WHERE provider = ? AND provider_user_id = ?",
  )
    .bind(provider, providerUserId)
    .first<{ id: string }>();

  let userId: string;
  if (existing) {
    userId = existing.id;
    await ctx.env.DB.prepare(
      "UPDATE users SET display_name = ?, avatar_url = ?, updated_at = ? WHERE id = ?",
    )
      .bind(displayName, avatarUrl, now, userId)
      .run();
  } else {
    userId = `usr_${randomTokenBase64Url(12)}`;
    await ctx.env.DB.prepare(
      `INSERT INTO users (id, provider, provider_user_id, display_name, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(userId, provider, providerUserId, displayName, avatarUrl, now, now)
      .run();
  }

  const sessionToken = await createSession(userId, ctx.env);
  const headers = new Headers({
    Location: `${origin}/`,
    "Cache-Control": "no-store",
  });
  headers.append("Set-Cookie", buildCookie(OAUTH_STATE_COOKIE_NAME, "", ctx.request, 0));
  headers.append(
    "Set-Cookie",
    buildCookie(SESSION_COOKIE_NAME, sessionToken, ctx.request, SESSION_TTL_SECONDS),
  );

  return new Response(null, { status: 302, headers });
}
