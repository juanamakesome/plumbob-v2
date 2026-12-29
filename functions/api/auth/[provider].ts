// Initiates Discord or Google OAuth 2.0 flow with PKCE (S256) and cryptographic state
// stored in an HttpOnly SameSite=Lax cookie.

import {
  buildCookie,
  getExpectedOrigin,
  jsonResponse,
  OAUTH_STATE_COOKIE_NAME,
  randomTokenBase64Url,
  sha256Base64Url,
} from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(
  ctx: PagesContext<{ provider: string }>,
): Promise<Response> {
  const provider = ctx.params.provider;
  if (provider !== "discord" && provider !== "google") {
    return jsonResponse({ error: "Unsupported provider" }, 404);
  }
  if (!ctx.env.DB) {
    return jsonResponse({ error: "Cloud sync is not enabled on this deployment" }, 503);
  }

  const origin = getExpectedOrigin(ctx.request, ctx.env);
  const redirectUri = `${origin}/api/auth/${provider}/callback`;
  const state = randomTokenBase64Url(24);
  const codeVerifier = randomTokenBase64Url(32);
  const codeChallenge = await sha256Base64Url(codeVerifier);

  let authUrl: URL;
  if (provider === "discord") {
    if (!ctx.env.DISCORD_CLIENT_ID || !ctx.env.DISCORD_CLIENT_SECRET) {
      return jsonResponse({ error: "Discord sign-in is not configured" }, 503);
    }
    authUrl = new URL("https://discord.com/oauth2/authorize");
    authUrl.searchParams.set("client_id", ctx.env.DISCORD_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "identify");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
  } else {
    if (!ctx.env.GOOGLE_CLIENT_ID || !ctx.env.GOOGLE_CLIENT_SECRET) {
      return jsonResponse({ error: "Google sign-in is not configured" }, 503);
    }
    authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", ctx.env.GOOGLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
  }

  const statePayload = JSON.stringify({ provider, state, codeVerifier });

  return new Response(null, {
    status: 302,
    headers: {
      Location: authUrl.toString(),
      "Cache-Control": "no-store",
      "Set-Cookie": buildCookie(OAUTH_STATE_COOKIE_NAME, statePayload, ctx.request, 600),
    },
  });
}
