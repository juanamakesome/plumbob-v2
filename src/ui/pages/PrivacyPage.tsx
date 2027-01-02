// Privacy Policy legal folio for Plumbob Lineage.

import { ArrowLeft, ShieldCheck } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface PrivacyPageProps {
  onNavigate: (path: PublicRoute) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-parchment-400 transition hover:text-plumbob-300"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Home
      </button>

      <header className="mt-6 border-b border-brass-400/22 pb-7">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
          Privacy Policy · Last Updated January 2027
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Your saves stay yours.
        </h1>
      </header>

      <div className="mt-8 rounded-r-[3px] border-l-[3px] border-plumbob-400 bg-velvet-900/55 px-5 py-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-plumbob-400" />
          <div className="text-xs leading-relaxed text-parchment-200">
            <strong className="text-plumbob-200">Plain-English Summary:</strong> Plumbob Lineage
            parses your <code className="font-mono text-plumbob-300">.save</code> files 100% locally
            in your browser. We do not run ad trackers, sell data, or require an account. Data only
            leaves your device if you explicitly opt in to Cloud Sync or publish a public share
            link.
          </div>
        </div>
      </div>

      <article className="mt-10 divide-y divide-brass-400/16 border-t border-brass-400/22 text-sm leading-relaxed text-parchment-300">
        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            1. Local-First Browser Storage (Default Mode)
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            When you drop a Sims 4 <code className="font-mono text-xs text-plumbob-200">.save</code>{" "}
            file or grant read-only access to your <code className="font-mono text-xs">saves/</code>{" "}
            folder, all binary decompression and genealogy extraction runs strictly inside your
            browser’s Web Worker. Your raw <code className="font-mono text-xs">.save</code> file is
            never uploaded. Extracted trees, portraits, notes, and challenge progress are saved
            locally in your browser’s IndexedDB storage.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            2. Optional Cloud Sync &amp; OAuth Sign-In
          </h2>
          <div className="mt-2 sm:col-span-8 sm:mt-0">
            <p>
              If Cloud Sync is enabled on the deployment you are using and you choose to sign in
              with Discord or Google, we store only the minimum account identifiers needed to
              associate your synced trees with your session:
            </p>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs text-parchment-300">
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
          </div>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            3. Spoiler-Free Public Share Links
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            When you create a public share link, a sanitized snapshot of that tree is stored on the
            server so anyone with the link can view it in read-only mode. Before publishing,
            relationships marked <em>Hidden Spoiler</em> or <em>Secret in Lore</em> and raw save
            relationship flags are automatically stripped. You can revoke any share link at any time
            from the Share &amp; Cloud Sync modal, which deletes that public snapshot immediately.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            4. Deleting Your Data
          </h2>
          <div className="mt-2 space-y-2 sm:col-span-8 sm:mt-0">
            <p>
              <strong>Local data:</strong> Delete individual trees from the home screen or clear
              your browser site data for this domain at any time.
            </p>
            <p>
              <strong>Cloud data:</strong> Inside the Share &amp; Cloud Sync modal, you can delete
              any synced tree, revoke any active share link, or sign out to clear your session
              cookie.
            </p>
          </div>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            5. Third-Party Services &amp; Analytics
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            Plumbob Lineage does not embed third-party ad networks, behavioral analytics, or social
            tracking pixels. We use cookie-free Cloudflare Web Analytics to measure aggregated page
            views, referrers, and page performance without cookies, local storage tracking, or
            cross-site identifiers. Our Content Security Policy restricts external scripts solely to
            Cloudflare&apos;s analytics beacon and blocks all other third-party scripts.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            6. Contact
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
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
