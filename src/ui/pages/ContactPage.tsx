// Contact page for Plumbob Lineage (direct email + Resend-backed contact form).

import { ArrowLeft, CheckCircle2, Mail, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface ContactPageProps {
  onNavigate: (path: PublicRoute) => void;
}

type ContactTopic = "feedback" | "bug" | "privacy" | "other";

const TOPIC_OPTIONS: { value: ContactTopic; label: string }[] = [
  { value: "feedback", label: "Feedback or Feature Idea" },
  { value: "bug", label: "Bug or .save Parsing Issue" },
  { value: "privacy", label: "Privacy, Data Deletion, or Takedown" },
  { value: "other", label: "General Question" },
];

export function ContactPage({ onNavigate }: ContactPageProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<ContactTopic>("feedback");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          topic,
          message: message.trim(),
          website,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(
          data.error ??
            "Could not send your message right now. Please email hello@plumboblineage.com directly.",
        );
        return;
      }
      setSubmitted(true);
      setName("");
      setEmail("");
      setMessage("");
      setTopic("feedback");
    } catch {
      setError(
        "Network error while sending your message. Please email hello@plumboblineage.com directly.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-parchment-400 transition hover:text-plumbob-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </button>

      <header className="mt-6">
        <p className="font-mono text-[11px] tracking-widest text-brass-300 uppercase">
          Contact
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Say hello.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-parchment-300">
          Have a feature idea, a save-parsing bug, or a privacy/takedown request? Send a note below
          or email us directly.
        </p>
      </header>

      <div className="scrapbook-plate relative mt-8 rounded-2xl border border-plumbob-400/25 p-5">
        <BrassPhotoCorners />
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-plumbob-400" />
          <div className="text-xs leading-relaxed text-parchment-200">
            <strong className="text-plumbob-200">Direct Email:</strong>{" "}
            <a
              href="mailto:hello@plumboblineage.com"
              className="font-mono text-plumbob-300 underline decoration-plumbob-400/40 underline-offset-4 hover:text-plumbob-200"
            >
              hello@plumboblineage.com
            </a>
            <p className="mt-1 text-parchment-400">
              Please don&apos;t attach raw <code className="font-mono">.save</code> files unless
              asked—describing the expansion packs or mods involved is usually enough to debug a
              parsing issue.
            </p>
          </div>
        </div>
      </div>

      <section className="heirloom-surface relative mt-8 rounded-2xl border border-brass-400/22 p-6 sm:p-8">
        <BrassPhotoCorners />
        {submitted ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-plumbob-400" />
            <h2 className="font-display mt-3 text-xl font-semibold text-parchment-50">
              Message sent
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-parchment-300">
              Thanks for reaching out. Your note is on its way to{" "}
              <span className="font-mono text-plumbob-200">hello@plumboblineage.com</span>, and
              we&apos;ll reply to your email address if needed.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-6 rounded-xl border border-brass-400/30 bg-velvet-900 px-4 py-2 text-xs font-semibold text-parchment-200 transition hover:border-brass-300/60"
            >
              Send Another Message
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            {/* Hidden honeypot field */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="contact-website">Website</label>
              <input
                id="contact-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-medium text-parchment-200"
                >
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name or handle"
                  className="mt-1.5 w-full rounded-xl border border-brass-400/25 bg-velvet-950/80 px-3.5 py-2.5 text-sm text-parchment-100 placeholder:text-parchment-500 focus:border-plumbob-400/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-xs font-medium text-parchment-200"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-xl border border-brass-400/25 bg-velvet-950/80 px-3.5 py-2.5 text-sm text-parchment-100 placeholder:text-parchment-500 focus:border-plumbob-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-topic"
                className="block text-xs font-medium text-parchment-200"
              >
                Topic
              </label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as ContactTopic)}
                className="mt-1.5 w-full rounded-xl border border-brass-400/25 bg-velvet-950/80 px-3.5 py-2.5 text-sm text-parchment-100 focus:border-plumbob-400/60 focus:outline-none"
              >
                {TOPIC_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-medium text-parchment-200"
              >
                Message
              </label>
              <textarea
                id="contact-message"
                required
                minLength={10}
                maxLength={4000}
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us what's on your mind..."
                className="mt-1.5 w-full rounded-xl border border-brass-400/25 bg-velvet-950/80 px-3.5 py-2.5 text-sm text-parchment-100 placeholder:text-parchment-500 focus:border-plumbob-400/60 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-parchment-400">
                Your email is only used to reply to this message.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-plumbob-400 px-5 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Sending…" : "Send Message"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
