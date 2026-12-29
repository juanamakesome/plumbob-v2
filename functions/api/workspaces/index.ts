import { getAuthenticatedUser, jsonResponse } from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(ctx: PagesContext): Promise<Response> {
  if (!ctx.env.DB) {
    return jsonResponse({ error: "Cloud sync not configured" }, 503);
  }
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) {
    return jsonResponse({ error: "Authentication required" }, 401);
  }

  const { results } = await ctx.env.DB.prepare(
    `SELECT id, name, save_slot_id, sim_count, created_at, updated_at
     FROM workspaces
     WHERE user_id = ?
     ORDER BY updated_at DESC`,
  )
    .bind(user.id)
    .all<{
      id: string;
      name: string;
      save_slot_id: string;
      sim_count: number;
      created_at: string;
      updated_at: string;
    }>();

  return jsonResponse({
    workspaces: results.map((r) => ({
      id: r.id,
      name: r.name,
      saveSlotId: r.save_slot_id,
      simCount: r.sim_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
}
