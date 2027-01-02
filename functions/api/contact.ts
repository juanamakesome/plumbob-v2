// Contact form endpoint powered by Resend REST API.
// Sends plain-text inquiries to hello@plumboblineage.com with Reply-To set to the sender.

import {
  jsonResponse,
  readBoundedRequestText,
  sha256Hex,
  verifyCsrfOrigin,
} from "../_lib/security";
import type { Env, PagesContext } from "../_lib/types";

const MAX_CONTACT_BODY_BYTES = 16 * 1024;
const DEFAULT_CONTACT_EMAIL = "hello@plumboblineage.com";
const DEFAULT_FROM_HEADER = "Plumbob Lineage <hello@plumboblineage.com>";
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Per-isolate sliding-window timestamps keyed by SHA-256(clientIp)
const isolateRateLog = new Map<string, number[]>();

export function resetContactRateLimitForTests(): void {
  isolateRateLog.clear();
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  return "local";
}

async function checkAndConsumeRateLimit(request: Request, env: Env): Promise<boolean> {
  const nowMs = Date.now();
  const cutoffMs = nowMs - RATE_LIMIT_WINDOW_MS;
  const ipHash = await sha256Hex(`contact:${getClientIp(request)}`);

  // 1. Fast per-isolate sliding-window check
  const existing = (isolateRateLog.get(ipHash) ?? []).filter((ts) => ts > cutoffMs);
  if (existing.length >= RATE_LIMIT_MAX_REQUESTS) {
    isolateRateLog.set(ipHash, existing);
    return false;
  }

  // 2. Cross-isolate D1 sliding-window check when DB is configured
  if (env.DB) {
    const nowIso = new Date(nowMs).toISOString();
    const cutoffIso = new Date(cutoffMs).toISOString();
    try {
      await env.DB.prepare("DELETE FROM contact_rate_limits WHERE created_at <= ?")
        .bind(cutoffIso)
        .run();
      const row = await env.DB.prepare(
        "SELECT COUNT(*) AS cnt FROM contact_rate_limits WHERE ip_hash = ? AND created_at > ?",
      )
        .bind(ipHash, cutoffIso)
        .first<{ cnt: number }>();
      if ((row?.cnt ?? 0) >= RATE_LIMIT_MAX_REQUESTS) {
        return false;
      }
      await env.DB.prepare(
        "INSERT INTO contact_rate_limits (ip_hash, created_at) VALUES (?, ?)",
      )
        .bind(ipHash, nowIso)
        .run();
    } catch {
      // If migration 0002 hasn't been applied yet, fall back gracefully to isolate limiter
    }
  }

  existing.push(nowMs);
  isolateRateLog.set(ipHash, existing);
  if (isolateRateLog.size > 2000) {
    for (const [k, list] of isolateRateLog.entries()) {
      const fresh = list.filter((ts) => ts > cutoffMs);
      if (fresh.length === 0) isolateRateLog.delete(k);
      else isolateRateLog.set(k, fresh);
    }
  }
  return true;
}

const TOPIC_LABELS: Record<string, string> = {
  feedback: "Feedback",
  bug: "Bug Report",
  privacy: "Privacy / Takedown",
  other: "General Inquiry",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface ContactPayload {
  name?: unknown;
  email?: unknown;
  topic?: unknown;
  message?: unknown;
  website?: unknown; // Honeypot field — must stay empty for real users
}

function sanitizeHeaderLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export async function onRequestPost(ctx: PagesContext): Promise<Response> {
  if (!verifyCsrfOrigin(ctx.request, ctx.env)) {
    return jsonResponse({ error: "Invalid request origin." }, 403);
  }

  const rawBody = await readBoundedRequestText(ctx.request, MAX_CONTACT_BODY_BYTES);
  if (rawBody === null) {
    return jsonResponse({ error: "Message payload is too large." }, 413);
  }

  let parsed: ContactPayload;
  try {
    parsed = JSON.parse(rawBody) as ContactPayload;
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  // Silently accept honeypot submissions so automated bots don't retry
  if (typeof parsed.website === "string" && parsed.website.trim().length > 0) {
    return jsonResponse({ ok: true });
  }

  const name = typeof parsed.name === "string" ? sanitizeHeaderLine(parsed.name) : "";
  const email = typeof parsed.email === "string" ? sanitizeHeaderLine(parsed.email) : "";
  const rawTopic = typeof parsed.topic === "string" ? parsed.topic.trim().toLowerCase() : "feedback";
  const topicLabel = TOPIC_LABELS[rawTopic] ?? TOPIC_LABELS.other!;
  const message = typeof parsed.message === "string" ? parsed.message.trim() : "";

  if (name.length < 1 || name.length > 100) {
    return jsonResponse({ error: "Please enter your name (1–100 characters)." }, 400);
  }
  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return jsonResponse({ error: "Please enter a valid email address." }, 400);
  }
  if (message.length < 10 || message.length > 4000) {
    return jsonResponse(
      { error: "Please enter a message between 10 and 4,000 characters." },
      400,
    );
  }

  const apiKey = ctx.env.RESEND_API_KEY?.trim();
  const toEmail = ctx.env.CONTACT_TO_EMAIL?.trim() || DEFAULT_CONTACT_EMAIL;
  const fromHeader = ctx.env.CONTACT_FROM_EMAIL?.trim() || DEFAULT_FROM_HEADER;

  if (!apiKey) {
    return jsonResponse(
      {
        error: `The contact form isn't enabled on this deployment yet. Please email ${toEmail} directly.`,
      },
      503,
    );
  }

  const allowed = await checkAndConsumeRateLimit(ctx.request, ctx.env);
  if (!allowed) {
    return jsonResponse(
      {
        error: `Too many messages sent recently. Please wait a few minutes or email ${toEmail} directly.`,
      },
      429,
      { "Retry-After": String(Math.ceil(RATE_LIMIT_WINDOW_MS / 1000)) },
    );
  }

  const textBody = [
    `Topic: ${topicLabel}`,
    `From: ${name} <${email}>`,
    "",
    message,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromHeader,
        to: [toEmail],
        reply_to: email,
        subject: `[Plumbob Lineage · ${topicLabel}] ${name}`,
        text: textBody,
      }),
    });

    if (!res.ok) {
      return jsonResponse(
        {
          error: `Could not deliver your message right now. Please email ${toEmail} directly.`,
        },
        502,
      );
    }

    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse(
      {
        error: `Could not deliver your message right now. Please email ${toEmail} directly.`,
      },
      502,
    );
  }
}
