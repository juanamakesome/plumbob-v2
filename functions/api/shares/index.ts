// Create and list spoiler-free public share snapshots.
// Server-side strips all hidden_spoiler & secret_in_lore edges before storing.

import { sanitizeWorkspaceForPublicShare } from "../../../src/shared/shareSanitizer";
import { parseWorkspaceJson } from "../../../src/storage/export";
import {
  getAuthenticatedUser,
  jsonResponse,
  MAX_CLOUD_WORKSPACE_BYTES,
  MAX_SHARES_PER_USER,
  randomTokenBase64Url,
  readBoundedRequestText,
  verifyCsrfOrigin,
} from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(ctx: PagesContext): Promise<Response> {
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const { results } = await ctx.env.DB.prepare(
    `SELECT slug, workspace_id, title, sim_count, created_at, updated_at
     FROM public_shares
     WHERE user_id = ?
     ORDER BY updated_at DESC`,
  )
    .bind(user.id)
    .all<{
      slug: string;
      workspace_id: string;
      title: string;
      sim_count: number;
      created_at: string;
      updated_at: string;
    }>();

  return jsonResponse({
    shares: results.map((r) => ({
      slug: r.slug,
      workspaceId: r.workspace_id,
      title: r.title,
      simCount: r.sim_count,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
}

export async function onRequestPost(ctx: PagesContext): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin" }, 403);
  }
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const rawBody = await readBoundedRequestText(ctx.request, MAX_CLOUD_WORKSPACE_BYTES);
  if (rawBody === null) {
    return jsonResponse({ error: "Share payload exceeds 10 MB limit" }, 413);
  }

  let parsedBody: {
    workspace?: unknown;
    includeNotes?: boolean;
    includeEvents?: boolean;
  };
  try {
    parsedBody = JSON.parse(rawBody) as {
      workspace?: unknown;
      includeNotes?: boolean;
      includeEvents?: boolean;
    };
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  let validated;
  try {
    validated = parseWorkspaceJson(JSON.stringify(parsedBody.workspace ?? null));
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Invalid workspace" },
      400,
    );
  }

  // Server-side spoiler & secret-in-lore stripping
  const sanitized = sanitizeWorkspaceForPublicShare(validated, {
    includeNotes: parsedBody.includeNotes === true,
    includeEvents: parsedBody.includeEvents !== false,
  });

  const now = new Date().toISOString();
  const simCount = Object.keys(sanitized.save.sims).length;
  const serialized = JSON.stringify(sanitized);

  // Reuse existing share slug for the same (user, workspace_id) if one exists
  const existing = await ctx.env.DB.prepare(
    "SELECT slug FROM public_shares WHERE user_id = ? AND workspace_id = ?",
  )
    .bind(user.id, sanitized.profile.id)
    .first<{ slug: string }>();

  if (existing) {
    await ctx.env.DB.prepare(
      `UPDATE public_shares
       SET title = ?, sim_count = ?, payload_json = ?, updated_at = ?
       WHERE slug = ? AND user_id = ?`,
    )
      .bind(sanitized.profile.name, simCount, serialized, now, existing.slug, user.id)
      .run();

    return jsonResponse({
      slug: existing.slug,
      title: sanitized.profile.name,
      simCount,
      updatedAt: now,
    });
  }

  const countRow = await ctx.env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM public_shares WHERE user_id = ?",
  )
    .bind(user.id)
    .first<{ cnt: number }>();
  if ((countRow?.cnt ?? 0) >= MAX_SHARES_PER_USER) {
    return jsonResponse(
      { error: `Share limit reached (${MAX_SHARES_PER_USER} active links max)` },
      429,
    );
  }

  const slug = randomTokenBase64Url(9); // 12-char URL-safe slug
  await ctx.env.DB.prepare(
    `INSERT INTO public_shares (slug, user_id, workspace_id, title, sim_count, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      slug,
      user.id,
      sanitized.profile.id,
      sanitized.profile.name,
      simCount,
      serialized,
      now,
      now,
    )
    .run();

  return jsonResponse(
    {
      slug,
      title: sanitized.profile.name,
      simCount,
      updatedAt: now,
    },
    201,
  );
}
