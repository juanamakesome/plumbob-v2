// Privacy Policy page for Plumbob Lineage.

import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface PrivacyPageProps {
  onNavigate: (path: PublicRoute) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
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
          Privacy Policy
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Your saves stay yours.
        </h1>
        <p className="mt-2 font-mono text-xs text-parchment-400">Last updated: December 2026</p>
      </header>

      <div className="scrapbook-plate relative mt-8 rounded-2xl border border-plumbob-400/25 p-5">
        <BrassPhotoCorners />
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-plumbob-400" />
          <div className="text-xs leading-relaxed text-parchment-200">
            <strong className="text-plumbob-200">Plain-English Summary:</strong> Plumbob Lineage
            parses your <code className="font-mono text-plumbob-300">.save</code> files 100% locally
            in your browser. We do not run ad trackers, sell data, or require an account. Data only
            leaves your device if you explicitly opt in to Cloud Sync or publish a public share
            link.
          </div>
        </div>
      </div>

      <article className="mt-8 space-y-7 text-sm leading-relaxed text-parchment-300">
        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            1. Local-First Browser Storage (Default Mode)
          </h2>
          <p className="mt-2">
            When you drop a Sims 4 <code className="font-mono text-xs text-plumbob-200">.save</code>{" "}
            file or grant read-only access to your <code className="font-mono text-xs">saves/</code>{" "}
            folder, all binary decompression and genealogy extraction runs strictly inside your
            browser’s Web Worker. Your raw <code className="font-mono text-xs">.save</code> file is
            never uploaded. Extracted trees, portraits, notes, and challenge progress are saved
            locally in your browser’s IndexedDB storage.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            2. Optional Cloud Sync &amp; OAuth Sign-In
          </h2>
          <p className="mt-2">
            If Cloud Sync is enabled on the deployment you are using and you choose to sign in with
            Discord or Google, we store only the minimum account identifiers needed to associate
            your synced trees with your session:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs text-parchment-300">
            <li>Your OAuth provider name (Discord or Google) and provider user ID.</li>
            <li>Your public display name from that provider.</li>
            <li>
              A SHA-256 hashed session token stored in a strict{" "}
              <code className="font-mono text-parchment-200">HttpOnly; Secure; SameSite=Lax</code>{" "}
              cookie (used strictly for authentication—no advertising or cross-site tracking
              cookies).
            </li>
            <li>
              The workspace JSON snapshots you explicitly choose to upload via &ldquo;Sync to
              Cloud&rdquo;.
            </li>
          </ul>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            3. Spoiler-Free Public Share Links
          </h2>
          <p className="mt-2">
            When you create a public share link, a sanitized snapshot of that tree is stored on the
            server so anyone with the link can view it in read-only mode. Before publishing,
            relationships marked <em>Hidden Spoiler</em> or <em>Secret in Lore</em> and raw save
            relationship flags are automatically stripped. You can revoke any share link at any time
            from the Share &amp; Cloud Sync modal, which deletes that public snapshot immediately.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            4. Deleting Your Data
          </h2>
          <p className="mt-2">
            <strong>Local data:</strong> Delete individual trees from the home screen or clear your
            browser site data for this domain at any time.
          </p>
          <p className="mt-2">
            <strong>Cloud data:</strong> Inside the Share &amp; Cloud Sync modal, you can delete any
            synced tree, revoke any active share link, or sign out to clear your session cookie.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            5. Third-Party Services &amp; Analytics
          </h2>
          <p className="mt-2">
            Plumbob Lineage does not embed third-party ad networks, behavioral analytics, or social
            tracking pixels. We use cookie-free Cloudflare Web Analytics to measure aggregated page
            views, referrers, and page performance without cookies, local storage tracking, or
            cross-site identifiers. Our Content Security Policy restricts external scripts solely to
            Cloudflare&apos;s analytics beacon and blocks all other third-party scripts.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            6. Contact
          </h2>
          <p className="mt-2">
            For privacy questions, account deletion assistance, or abuse reports, email{" "}
            <a
              href="mailto:hello@plumboblineage.com"
              className="text-plumbob-300 underline decoration-plumbob-400/40 underline-offset-4 hover:text-plumbob-200"
            >
              hello@plumboblineage.com
            </a>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
