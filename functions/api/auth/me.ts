import { getAuthenticatedUser, jsonResponse } from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(ctx: PagesContext): Promise<Response> {
  const cloudEnabled = Boolean(ctx.env.DB);
  const providers = {
    discord: Boolean(ctx.env.DISCORD_CLIENT_ID && ctx.env.DISCORD_CLIENT_SECRET),
    google: Boolean(ctx.env.GOOGLE_CLIENT_ID && ctx.env.GOOGLE_CLIENT_SECRET),
  };

  const user = cloudEnabled ? await getAuthenticatedUser(ctx.request, ctx.env) : null;

  return jsonResponse({
    cloudEnabled,
    providers,
    user,
  });
}
