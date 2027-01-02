import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequestPost, resetContactRateLimitForTests } from "../functions/api/contact";
import type { Env, PagesContext } from "../functions/_lib/types";

function makeContext(
  body: unknown,
  env: Env = { APP_ORIGIN: "https://plumboblineage.com", RESEND_API_KEY: "re_test_123" },
  origin = "https://plumboblineage.com",
): PagesContext {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (origin) headers.set("Origin", origin);
  return {
    request: new Request("https://plumboblineage.com/api/contact", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
    params: {},
  };
}

describe("POST /api/contact", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    resetContactRateLimitForTests();
  });

  it("rejects cross-origin requests", async () => {
    const res = await onRequestPost(
      makeContext(
        { name: "Bella", email: "bella@example.com", message: "Hello from Willow Creek!" },
        undefined,
        "https://evil.example",
      ),
    );
    expect(res.status).toBe(403);
  });

  it("validates required fields", async () => {
    const res = await onRequestPost(
      makeContext({ name: "Bella", email: "not-an-email", message: "Too short" }),
    );
    expect(res.status).toBe(400);
  });

  it("silently accepts honeypot submissions without calling Resend", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await onRequestPost(
      makeContext({
        name: "Bot",
        email: "bot@example.com",
        message: "Buy cheap simoleons right now!",
        website: "https://spam.example",
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns 503 when RESEND_API_KEY is not configured", async () => {
    const res = await onRequestPost(
      makeContext(
        { name: "Bella", email: "bella@example.com", message: "Hello from Willow Creek!" },
        { APP_ORIGIN: "https://plumboblineage.com" },
      ),
    );
    expect(res.status).toBe(503);
  });

  it("sends email via Resend REST API with Reply-To set to sender", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ id: "em_123" }), { status: 200 }));

    const res = await onRequestPost(
      makeContext({
        name: "Bella Goth",
        email: "bella@example.com",
        topic: "bug",
        message: "Found a save parsing edge case with ghosts.",
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe("https://api.resend.com/emails");
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer re_test_123");

    const sent = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(sent.from).toBe("Plumbob Lineage <hello@plumboblineage.com>");
    expect(sent.to).toEqual(["hello@plumboblineage.com"]);
    expect(sent.reply_to).toBe("bella@example.com");
    expect(sent.subject).toBe("[Plumbob Lineage · Bug Report] Bella Goth");
  });

  it("returns 502 when Resend rejects the request", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401 }),
    );

    const res = await onRequestPost(
      makeContext({
        name: "Bella Goth",
        email: "bella@example.com",
        topic: "feedback",
        message: "Love the heirloom scrapbook theme!",
      }),
    );
    expect(res.status).toBe(502);
  });

  it("rate-limits excessive submissions from the same IP with 429", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "em_ok" }), { status: 200 }),
    );

    const sendFromIp = (ip: string) =>
      onRequestPost({
        request: new Request("https://plumboblineage.com/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://plumboblineage.com",
            "CF-Connecting-IP": ip,
          },
          body: JSON.stringify({
            name: "Spammer",
            email: "spam@example.com",
            topic: "other",
            message: "Testing contact endpoint rate limit enforcement.",
          }),
        }),
        env: { APP_ORIGIN: "https://plumboblineage.com", RESEND_API_KEY: "re_test_123" },
        params: {},
      });

    for (let i = 0; i < 5; i++) {
      expect((await sendFromIp("203.0.113.42")).status).toBe(200);
    }
    const sixth = await sendFromIp("203.0.113.42");
    expect(sixth.status).toBe(429);
    expect(sixth.headers.get("retry-after")).toBeTruthy();
  });
});
