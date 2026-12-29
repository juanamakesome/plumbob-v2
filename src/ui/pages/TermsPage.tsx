// Terms of Service & Fan Project Disclaimer page for Plumbob Lineage.

import { ArrowLeft, Scale } from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface TermsPageProps {
  onNavigate: (path: PublicRoute) => void;
}

export function TermsPage({ onNavigate }: TermsPageProps) {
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
          Terms of Service
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Terms &amp; Community Disclaimer
        </h1>
        <p className="mt-2 font-mono text-xs text-parchment-400">Last updated: December 2026</p>
      </header>

      <div className="scrapbook-plate relative mt-8 rounded-2xl border border-brass-400/25 p-5">
        <BrassPhotoCorners />
        <div className="flex items-start gap-3">
          <Scale className="mt-0.5 h-5 w-5 shrink-0 text-brass-300" />
          <div className="text-xs leading-relaxed text-parchment-200">
            <strong className="text-brass-200">Unofficial Fan Tool:</strong> Plumbob Lineage is an
            independent, community-built project. It is not affiliated with, endorsed by, sponsored
            by, or specifically approved by Electronic Arts Inc. or Maxis. <em>The Sims</em>,{" "}
            <em>The Sims 4</em>, and <em>Plumbob</em> are registered trademarks of Electronic Arts
            Inc.
          </div>
        </div>
      </div>

      <article className="mt-8 space-y-7 text-sm leading-relaxed text-parchment-300">
        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            1. Use of the Service
          </h2>
          <p className="mt-2">
            Plumbob Lineage is provided free of charge for personal, non-commercial use in viewing,
            organizing, and sharing family trees from your own <em>The Sims 4</em> save files. By
            using the site, you agree to use it lawfully and not attempt to disrupt, overload, or
            abuse any optional cloud sync or sharing endpoints.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            2. Your Content &amp; Backups
          </h2>
          <p className="mt-2">
            You retain full ownership of any portraits, lore notes, custom events, and family tree
            exports you create. Because local mode stores data inside your browser’s IndexedDB, you
            are responsible for periodically exporting{" "}
            <code className="font-mono text-xs text-brass-200">.plumbob.json</code> backups if you
            want guaranteed long-term preservation across browser resets or device changes.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            3. Public Share Links &amp; Acceptable Use
          </h2>
          <p className="mt-2">
            If you publish a public share link, you agree not to upload or share illegal, abusive,
            harassing, or infringing content (including portraits or notes containing harmful or
            non-consensual material). We reserve the right to remove public share snapshots or
            suspend cloud access that violates these rules or exceeds reasonable storage limits.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            4. No Warranty
          </h2>
          <p className="mt-2">
            Plumbob Lineage is provided &ldquo;as is&rdquo; without warranties of any kind.{" "}
            <em>The Sims 4</em> save format is proprietary and may change with future game patches
            or mods. While Plumbob Lineage only reads your <code className="font-mono text-xs">.save</code>{" "}
            files in read-only mode and never modifies them, you should always keep regular backups
            of your game saves.
          </p>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-parchment-50">
            5. Updates to These Terms
          </h2>
          <p className="mt-2">
            We may update these Terms or our{" "}
            <button
              type="button"
              onClick={() => onNavigate("/privacy")}
              className="text-plumbob-300 underline decoration-plumbob-400/40 underline-offset-4 hover:text-plumbob-200"
            >
              Privacy Policy
            </button>{" "}
            as new features ship. Continued use of the site after changes are posted constitutes
            acceptance of the updated terms. Questions or takedown requests can be sent to{" "}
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
