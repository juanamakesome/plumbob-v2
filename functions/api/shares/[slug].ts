// Public read-only fetch & owner revocation for spoiler-free share links.
// Runs lightweight JSON hygiene + sanitizeWorkspaceForPublicShare on read as defense-in-depth,
// and emits ETag + edge caching headers to avoid unnecessary Worker CPU on popular share links.

import type { LineageWorkspace } from "../../../src/model/helpers";
import { sanitizeWorkspaceForPublicShare } from "../../../src/shared/shareSanitizer";
import { sanitizeJsonObject } from "../../../src/storage/export";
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

  const etag = `W/"${slug}-${row.updated_at}"`;
  const ifNoneMatch = ctx.request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "public, max-age=60, s-maxage=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  try {
    // Defense-in-depth: strip dangerous keys & re-sanitize on read without full Zod overhead
    const rawParsed = sanitizeJsonObject(JSON.parse(row.payload_json), 0) as LineageWorkspace;
    if (!rawParsed || rawParsed.version !== 2 || !rawParsed.save?.sims || !Array.isArray(rawParsed.edges)) {
      return jsonResponse({ error: "Shared tree data is corrupted" }, 500);
    }
    const safe = sanitizeWorkspaceForPublicShare(rawParsed, {
      includeNotes: Object.keys(rawParsed.notes ?? {}).length > 0,
      includeEvents: (rawParsed.events ?? []).length > 0,
    });
    return new Response(
      JSON.stringify({
        slug,
        title: row.title,
        updatedAt: row.updated_at,
        workspace: safe,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=60, s-maxage=300",
          ETag: etag,
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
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
