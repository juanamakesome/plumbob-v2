import {
  buildCookie,
  jsonResponse,
  revokeSession,
  SESSION_COOKIE_NAME,
  verifyCsrfOrigin,
} from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestPost(ctx: PagesContext): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin" }, 403);
  }

  await revokeSession(ctx.request, ctx.env);

  return jsonResponse(
    { ok: true },
    200,
    {
      "Set-Cookie": buildCookie(SESSION_COOKIE_NAME, "", ctx.request, 0),
    },
  );
}
