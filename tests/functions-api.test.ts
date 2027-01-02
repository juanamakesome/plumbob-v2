import { describe, expect, it } from "vitest";
import { createDemoWorkspace } from "@/data/demo-dynasty";
import { onRequestGet as authProviderGet } from "../functions/api/auth/[provider]";
import { onRequestPost as authLogoutPost } from "../functions/api/auth/logout";
import { onRequestGet as authMeGet } from "../functions/api/auth/me";
import {
  onRequestDelete as shareDelete,
  onRequestGet as shareGet,
} from "../functions/api/shares/[slug]";
import {
  onRequestGet as sharesListGet,
  onRequestPost as sharesCreatePost,
} from "../functions/api/shares/index";
import {
  onRequestDelete as workspaceDelete,
  onRequestGet as workspaceGet,
  onRequestPut as workspacePut,
} from "../functions/api/workspaces/[id]";
import { onRequestGet as workspacesListGet } from "../functions/api/workspaces/index";
import {
  createSession,
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "../functions/_lib/security";
import type { D1Database, D1PreparedStatement, Env, PagesContext } from "../functions/_lib/types";

// Minimal in-memory D1 mock supporting the SQL queries used in functions/api/*
function createMockD1() {
  const users = new Map<
    string,
    { id: string; provider: string; provider_user_id: string; display_name: string; avatar_url: string | null }
  >();
  const sessions = new Map<string, { token_hash: string; user_id: string; expires_at: string; created_at: string }>();
  const workspaces = new Map<
    string,
    {
      user_id: string;
      id: string;
      name: string;
      save_slot_id: string;
      sim_count: number;
      payload_json: string;
      created_at: string;
      updated_at: string;
    }
  >();
  const shares = new Map<
    string,
    {
      slug: string;
      user_id: string;
      workspace_id: string;
      title: string;
      sim_count: number;
      payload_json: string;
      created_at: string;
      updated_at: string;
    }
  >();

  const db: D1Database = {
    prepare(query: string): D1PreparedStatement {
      let args: unknown[] = [];
      const stmt: D1PreparedStatement = {
        bind(...values: unknown[]) {
          args = values;
          return stmt;
        },
        async first<T = Record<string, unknown>>() {
          const q = query.replace(/\s+/g, " ").trim();
          if (q.includes("FROM sessions s INNER JOIN users u")) {
            const [tokenHash, nowIso] = args as [string, string];
            const s = sessions.get(tokenHash);
            if (!s || s.expires_at <= nowIso) return null;
            const u = users.get(s.user_id);
            return (u ?? null) as T | null;
          }
          if (q.startsWith("SELECT payload_json FROM workspaces")) {
            const [userId, id] = args as [string, string];
            const w = workspaces.get(`${userId}:${id}`);
            return (w ? { payload_json: w.payload_json } : null) as T | null;
          }
          if (q.startsWith("SELECT id FROM workspaces WHERE user_id = ? AND id = ?")) {
            const [userId, id] = args as [string, string];
            const w = workspaces.get(`${userId}:${id}`);
            return (w ? { id: w.id } : null) as T | null;
          }
          if (q.startsWith("SELECT COUNT(*) AS cnt FROM workspaces")) {
            const [userId] = args as [string];
            const cnt = Array.from(workspaces.values()).filter((w) => w.user_id === userId).length;
            return { cnt } as T;
          }
          if (q.startsWith("SELECT slug FROM public_shares WHERE user_id = ? AND workspace_id = ?")) {
            const [userId, wsId] = args as [string, string];
            const hit = Array.from(shares.values()).find(
              (s) => s.user_id === userId && s.workspace_id === wsId,
            );
            return (hit ? { slug: hit.slug } : null) as T | null;
          }
          if (q.startsWith("SELECT COUNT(*) AS cnt FROM public_shares")) {
            const [userId] = args as [string];
            const cnt = Array.from(shares.values()).filter((s) => s.user_id === userId).length;
            return { cnt } as T;
          }
          if (q.startsWith("SELECT title, payload_json, updated_at FROM public_shares WHERE slug = ?")) {
            const [slug] = args as [string];
            const s = shares.get(slug);
            return (
              s ? { title: s.title, payload_json: s.payload_json, updated_at: s.updated_at } : null
            ) as T | null;
          }
          return null;
        },
        async all<T = Record<string, unknown>>() {
          const q = query.replace(/\s+/g, " ").trim();
          if (q.includes("FROM workspaces WHERE user_id = ?")) {
            const [userId] = args as [string];
            const results = Array.from(workspaces.values()).filter((w) => w.user_id === userId);
            return { results: results as T[], success: true };
          }
          if (q.includes("FROM public_shares WHERE user_id = ?")) {
            const [userId] = args as [string];
            const results = Array.from(shares.values()).filter((s) => s.user_id === userId);
            return { results: results as T[], success: true };
          }
          return { results: [], success: true };
        },
        async run() {
          const q = query.replace(/\s+/g, " ").trim();
          if (q.startsWith("DELETE FROM sessions WHERE expires_at")) {
            const [nowIso] = args as [string];
            for (const [k, s] of sessions.entries()) {
              if (s.expires_at <= nowIso) sessions.delete(k);
            }
          } else if (q.startsWith("INSERT INTO sessions")) {
            const [token_hash, user_id, expires_at, created_at] = args as [string, string, string, string];
            sessions.set(token_hash, { token_hash, user_id, expires_at, created_at });
          } else if (q.startsWith("DELETE FROM sessions WHERE token_hash = ?")) {
            sessions.delete(args[0] as string);
          } else if (q.startsWith("INSERT INTO workspaces")) {
            const [user_id, id, name, save_slot_id, sim_count, payload_json, created_at, updated_at] =
              args as [string, string, string, string, number, string, string, string];
            workspaces.set(`${user_id}:${id}`, {
              user_id,
              id,
              name,
              save_slot_id,
              sim_count,
              payload_json,
              created_at,
              updated_at,
            });
          } else if (q.startsWith("DELETE FROM workspaces")) {
            const [userId, id] = args as [string, string];
            workspaces.delete(`${userId}:${id}`);
          } else if (q.startsWith("INSERT INTO public_shares")) {
            const [slug, user_id, workspace_id, title, sim_count, payload_json, created_at, updated_at] =
              args as [string, string, string, string, number, string, string, string];
            shares.set(slug, {
              slug,
              user_id,
              workspace_id,
              title,
              sim_count,
              payload_json,
              created_at,
              updated_at,
            });
          } else if (q.startsWith("UPDATE public_shares")) {
            const [title, sim_count, payload_json, updated_at, slug, user_id] = args as [
              string,
              number,
              string,
              string,
              string,
              string,
            ];
            const prev = shares.get(slug);
            if (prev && prev.user_id === user_id) {
              shares.set(slug, { ...prev, title, sim_count, payload_json, updated_at });
            }
          } else if (q.startsWith("DELETE FROM public_shares")) {
            const [slug, userId] = args as [string, string];
            const prev = shares.get(slug);
            if (prev && prev.user_id === userId) shares.delete(slug);
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };

  return { db, users, sessions, workspaces, shares };
}

const ORIGIN = "https://plumboblineage.com";

function ctx<P extends Record<string, string> = Record<string, string>>(
  request: Request,
  env: Env,
  params: P = {} as P,
): PagesContext<P> {
  return { request, env, params };
}

describe("Cloudflare Pages Functions API (auth, workspaces, shares)", () => {
  it("initiates PKCE OAuth, reads /api/auth/me, and revokes session on /api/auth/logout", async () => {
    const mock = createMockD1();
    mock.users.set("usr_1", {
      id: "usr_1",
      provider: "discord",
      provider_user_id: "999",
      display_name: "Bella",
      avatar_url: "https://cdn.discordapp.com/avatars/999/abc.png?size=64",
    });
    const env: Env = {
      DB: mock.db,
      APP_ORIGIN: ORIGIN,
      DISCORD_CLIENT_ID: "cid",
      DISCORD_CLIENT_SECRET: "csec",
    };

    // PKCE redirect
    const oauthRes = await authProviderGet(
      ctx(new Request(`${ORIGIN}/api/auth/discord`), env, { provider: "discord" }),
    );
    expect(oauthRes.status).toBe(302);
    expect(oauthRes.headers.get("location")).toContain("code_challenge_method=S256");
    expect(oauthRes.headers.get("set-cookie")).toContain(OAUTH_STATE_COOKIE_NAME);

    // Authenticated /api/auth/me
    const sessionToken = await createSession("usr_1", env);
    const cookieHeader = `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionToken)}`;

    const meRes = await authMeGet(
      ctx(new Request(`${ORIGIN}/api/auth/me`, { headers: { Cookie: cookieHeader } }), env),
    );
    const meJson = (await meRes.json()) as { cloudEnabled: boolean; user: { id: string } | null };
    expect(meJson.cloudEnabled).toBe(true);
    expect(meJson.user?.id).toBe("usr_1");

    // Cross-origin logout rejected
    const badLogout = await authLogoutPost(
      ctx(
        new Request(`${ORIGIN}/api/auth/logout`, {
          method: "POST",
          headers: { Cookie: cookieHeader, Origin: "https://evil.example" },
        }),
        env,
      ),
    );
    expect(badLogout.status).toBe(403);

    // Same-origin logout revokes session
    const okLogout = await authLogoutPost(
      ctx(
        new Request(`${ORIGIN}/api/auth/logout`, {
          method: "POST",
          headers: { Cookie: cookieHeader, Origin: ORIGIN },
        }),
        env,
      ),
    );
    expect(okLogout.status).toBe(200);

    const meAfter = await authMeGet(
      ctx(new Request(`${ORIGIN}/api/auth/me`, { headers: { Cookie: cookieHeader } }), env),
    );
    const meAfterJson = (await meAfter.json()) as { user: unknown };
    expect(meAfterJson.user).toBeNull();
  });

  it("supports authenticated workspace PUT, LIST, GET, and DELETE", async () => {
    const mock = createMockD1();
    mock.users.set("usr_1", {
      id: "usr_1",
      provider: "google",
      provider_user_id: "g1",
      display_name: "Mortimer",
      avatar_url: null,
    });
    const env: Env = { DB: mock.db, APP_ORIGIN: ORIGIN };
    const token = await createSession("usr_1", env);
    const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
    const demo = createDemoWorkspace();

    const putRes = await workspacePut(
      ctx(
        new Request(`${ORIGIN}/api/workspaces/${demo.profile.id}`, {
          method: "PUT",
          headers: { Cookie: cookie, Origin: ORIGIN, "Content-Type": "application/json" },
          body: JSON.stringify(demo),
        }),
        env,
        { id: demo.profile.id },
      ),
    );
    expect(putRes.status).toBe(200);

    const listRes = await workspacesListGet(
      ctx(new Request(`${ORIGIN}/api/workspaces`, { headers: { Cookie: cookie } }), env),
    );
    const listJson = (await listRes.json()) as { workspaces: Array<{ id: string }> };
    expect(listJson.workspaces.map((w) => w.id)).toEqual([demo.profile.id]);

    const getRes = await workspaceGet(
      ctx(
        new Request(`${ORIGIN}/api/workspaces/${demo.profile.id}`, { headers: { Cookie: cookie } }),
        env,
        { id: demo.profile.id },
      ),
    );
    expect(getRes.status).toBe(200);

    const delRes = await workspaceDelete(
      ctx(
        new Request(`${ORIGIN}/api/workspaces/${demo.profile.id}`, {
          method: "DELETE",
          headers: { Cookie: cookie, Origin: ORIGIN },
        }),
        env,
        { id: demo.profile.id },
      ),
    );
    expect(delRes.status).toBe(200);
  });

  it("strips hidden genealogy, relationships, and birth/marriage events on public share + serves ETag 304", async () => {
    const mock = createMockD1();
    mock.users.set("usr_1", {
      id: "usr_1",
      provider: "discord",
      provider_user_id: "d1",
      display_name: "Elara",
      avatar_url: null,
    });
    const env: Env = { DB: mock.db, APP_ORIGIN: ORIGIN };
    const token = await createSession("usr_1", env);
    const cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const demo = createDemoWorkspace();
    // Mark Rowan -> Vesper parentage as hidden_spoiler AND add raw genealogy + birth event
    demo.save.sims["demo_vesper"]!.genealogy.push({
      relatedSimId: "demo_rowan",
      relationType: "RELATIONSHIP_FATHER",
      relationTypeValue: 1,
    });
    for (const e of demo.edges) {
      if (e.sourceSimId === "demo_rowan" && e.targetSimId === "demo_vesper") {
        e.visibility = "hidden_spoiler";
      }
    }
    demo.events.unshift({
      id: "ev_secret_birth",
      title: "Vesper Ember was born",
      description: "Parents: Rowan Ravencroft & Morgyn Ember.",
      inGameDate: null,
      generationNumber: 3,
      taggedSimIds: ["demo_vesper", "demo_rowan", "demo_morgyn"],
      kind: "birth",
      createdAt: new Date().toISOString(),
    });

    const createRes = await sharesCreatePost(
      ctx(
        new Request(`${ORIGIN}/api/shares`, {
          method: "POST",
          headers: { Cookie: cookie, Origin: ORIGIN, "Content-Type": "application/json" },
          body: JSON.stringify({ workspace: demo, includeNotes: false, includeEvents: true }),
        }),
        env,
      ),
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { slug: string };

    // List my shares
    const listRes = await sharesListGet(
      ctx(new Request(`${ORIGIN}/api/shares`, { headers: { Cookie: cookie } }), env),
    );
    const listJson = (await listRes.json()) as { shares: Array<{ slug: string }> };
    expect(listJson.shares.some((s) => s.slug === created.slug)).toBe(true);

    // Public GET verifies zero spoiler leakage + returns ETag
    const getRes = await shareGet(
      ctx(new Request(`${ORIGIN}/api/shares/${created.slug}`), env, { slug: created.slug }),
    );
    expect(getRes.status).toBe(200);
    const etag = getRes.headers.get("etag");
    expect(etag).toBeTruthy();

    const fetched = (await getRes.json()) as {
      workspace: {
        save: { sims: Record<string, { genealogy: Array<{ relatedSimId: string }> }> };
        events: Array<{ id: string }>;
        edges: Array<{ visibility: string }>;
      };
    };
    expect(fetched.workspace.edges.some((e) => e.visibility !== "public")).toBe(false);
    expect(
      fetched.workspace.save.sims["demo_vesper"]!.genealogy.some(
        (g) => g.relatedSimId === "demo_rowan",
      ),
    ).toBe(false);
    expect(fetched.workspace.events.some((e) => e.id === "ev_secret_birth")).toBe(false);

    // Conditional GET with matching ETag returns 304 Not Modified
    const cachedRes = await shareGet(
      ctx(
        new Request(`${ORIGIN}/api/shares/${created.slug}`, {
          headers: { "If-None-Match": etag! },
        }),
        env,
        { slug: created.slug },
      ),
    );
    expect(cachedRes.status).toBe(304);

    // Owner revocation deletes share
    const delRes = await shareDelete(
      ctx(
        new Request(`${ORIGIN}/api/shares/${created.slug}`, {
          method: "DELETE",
          headers: { Cookie: cookie, Origin: ORIGIN },
        }),
        env,
        { slug: created.slug },
      ),
    );
    expect(delRes.status).toBe(200);

    const afterDel = await shareGet(
      ctx(new Request(`${ORIGIN}/api/shares/${created.slug}`), env, { slug: created.slug }),
    );
    expect(afterDel.status).toBe(404);
  });
});
