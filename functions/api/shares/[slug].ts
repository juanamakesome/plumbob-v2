// Public read-only fetch & owner revocation for spoiler-free share links.
// Runs sanitizeWorkspaceForPublicShare as defense-in-depth on read.

import { sanitizeWorkspaceForPublicShare } from "../../../src/shared/shareSanitizer";
import { parseWorkspaceJson } from "../../../src/storage/export";
import {
  getAuthenticatedUser,
  isValidSlug,
  jsonResponse,
  verifyCsrfOrigin,
} from "../../_lib/security";
import type { PagesContext } from "../../_lib/types";

export async function onRequestGet(
  ctx: PagesContext<{ slug: string }>,
): Promise<Response> {
  if (!ctx.env.DB) return jsonResponse({ error: "Public shares not configured" }, 503);

  const slug = ctx.params.slug;
  if (!isValidSlug(slug)) return jsonResponse({ error: "Invalid share link" }, 400);

  const row = await ctx.env.DB.prepare(
    "SELECT title, payload_json, updated_at FROM public_shares WHERE slug = ?",
  )
    .bind(slug)
    .first<{ title: string; payload_json: string; updated_at: string }>();

  if (!row) return jsonResponse({ error: "Shared tree not found" }, 404);

  try {
    // Defense-in-depth: validate & re-sanitize on read so spoiler/secret edges can never leak
    const parsed = parseWorkspaceJson(row.payload_json);
    const safe = sanitizeWorkspaceForPublicShare(parsed, {
      includeNotes: Object.keys(parsed.notes).length > 0,
      includeEvents: parsed.events.length > 0,
    });
    return jsonResponse({
      slug,
      title: row.title,
      updatedAt: row.updated_at,
      workspace: safe,
    });
  } catch {
    return jsonResponse({ error: "Shared tree data is corrupted" }, 500);
  }
}

export async function onRequestDelete(
  ctx: PagesContext<{ slug: string }>,
): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin" }, 403);
  }
  if (!ctx.env.DB) return jsonResponse({ error: "Cloud sync not configured" }, 503);
  const user = await getAuthenticatedUser(ctx.request, ctx.env);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const slug = ctx.params.slug;
  if (!isValidSlug(slug)) return jsonResponse({ error: "Invalid share link" }, 400);

  await ctx.env.DB.prepare("DELETE FROM public_shares WHERE slug = ? AND user_id = ?")
    .bind(slug, user.id)
    .run();

  return jsonResponse({ ok: true });
}
