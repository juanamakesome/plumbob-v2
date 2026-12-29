// Contact form endpoint powered by Resend REST API.
// Sends plain-text inquiries to hello@plumboblineage.com with Reply-To set to the sender.

import {
  jsonResponse,
  readBoundedRequestText,
  verifyCsrfOrigin,
} from "../_lib/security";
import type { PagesContext } from "../_lib/types";

const MAX_CONTACT_BODY_BYTES = 16 * 1024;
const DEFAULT_CONTACT_EMAIL = "hello@plumboblineage.com";
const DEFAULT_FROM_HEADER = "Plumbob Lineage <hello@plumboblineage.com>";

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
