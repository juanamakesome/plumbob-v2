import { parseWorkspaceJson } from "../../../src/storage/export";
import {
  getAuthenticatedUser,
  isValidWorkspaceId,
  jsonResponse,
  MAX_CLOUD_WORKSPACE_BYTES,
  MAX_WORKSPACES_PER_USER,
  readBoundedRequestText,
  verifyCsrfOrigin,
} from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(
  ctx: PagesContext<{ id: string }>,
): Promise<Response> {
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const id = ctx.params.id;
  if (!isValidWorkspaceId(id)) return jsonResponse({ error: "Invalid workspace ID" }, 400);

  const row = await ctx.env.DB.prepare(
    "SELECT payload_json FROM workspaces WHERE user_id = ? AND id = ?",
  )
    .bind(user.id, id)
    .first<{ payload_json: string }>();

  if (!row) return jsonResponse({ error: "Workspace not found" }, 404);

  return new Response(row.payload_json, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function onRequestPut(
  ctx: PagesContext<{ id: string }>,
): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin" }, 403);
  }
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const id = ctx.params.id;
  if (!isValidWorkspaceId(id)) return jsonResponse({ error: "Invalid workspace ID" }, 400);

  const rawBody = await readBoundedRequestText(ctx.request, MAX_CLOUD_WORKSPACE_BYTES);
  if (rawBody === null) {
    return jsonResponse({ error: "Workspace exceeds 10 MB cloud sync limit" }, 413);
  }

  let validated;
  try {
    validated = parseWorkspaceJson(rawBody);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Invalid workspace payload" },
      400,
    );
  }

  if (validated.profile.id !== id) {
    return jsonResponse({ error: "Workspace ID mismatch" }, 400);
  }

  // Enforce per-user workspace cap when inserting a new workspace
  const existing = await ctx.env.DB.prepare(
    "SELECT id FROM workspaces WHERE user_id = ? AND id = ?",
  )
    .bind(user.id, id)
    .first<{ id: string }>();

  if (!existing) {
    const countRow = await ctx.env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM workspaces WHERE user_id = ?",
    )
      .bind(user.id)
      .first<{ cnt: number }>();
    if ((countRow?.cnt ?? 0) >= MAX_WORKSPACES_PER_USER) {
      return jsonResponse(
        { error: `Cloud limit reached (${MAX_WORKSPACES_PER_USER} workspaces max)` },
        429,
      );
    }
  }

  const now = new Date().toISOString();
  const simCount = Object.keys(validated.save.sims).length;
  const serialized = JSON.stringify(validated);

  await ctx.env.DB.prepare(
    `INSERT INTO workspaces (user_id, id, name, save_slot_id, sim_count, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, id) DO UPDATE SET
       name = excluded.name,
       save_slot_id = excluded.save_slot_id,
       sim_count = excluded.sim_count,
       payload_json = excluded.payload_json,
       updated_at = excluded.updated_at`,
  )
    .bind(
      user.id,
      id,
      validated.profile.name,
      validated.profile.saveSlotId,
      simCount,
      serialized,
      validated.profile.createdAt || now,
      now,
    )
    .run();

  return jsonResponse({
    ok: true,
    id,
    updatedAt: now,
    simCount,
  });
}

export async function onRequestDelete(
  ctx: PagesContext<{ id: string }>,
): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin" }, 403);
  }
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const id = ctx.params.id;
  if (!isValidWorkspaceId(id)) return jsonResponse({ error: "Invalid workspace ID" }, 400);

  await ctx.env.DB.prepare("DELETE FROM workspaces WHERE user_id = ? AND id = ?")
    .bind(user.id, id)
    .run();

  return jsonResponse({ ok: true });
}
