// Terms of Service & Fan Project Disclaimer legal folio for Plumbob Lineage.

import { ArrowLeft, Scale } from "lucide-react";
import type { PublicRoute } from "@/ui/SiteShell";

interface TermsPageProps {
  onNavigate: (path: PublicRoute) => void;
}

export function TermsPage({ onNavigate }: TermsPageProps) {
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
          Terms of Service · Last Updated January 2027
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-parchment-50 sm:text-4xl">
          Terms &amp; Community Disclaimer
        </h1>
      </header>

      <div className="mt-8 rounded-r-[3px] border-l-[3px] border-brass-400 bg-velvet-900/55 px-5 py-4">
        <div className="flex items-start gap-3">
          <Scale className="mt-0.5 h-4 w-4 shrink-0 text-brass-300" />
          <div className="text-xs leading-relaxed text-parchment-200">
            <strong className="text-brass-200">Unofficial Fan Tool:</strong> Plumbob Lineage is an
            independent, community-built project. It is not affiliated with, endorsed by, sponsored
            by, or specifically approved by Electronic Arts Inc. or Maxis. <em>The Sims</em>,{" "}
            <em>The Sims 4</em>, and <em>Plumbob</em> are registered trademarks of Electronic Arts
            Inc.
          </div>
        </div>
      </div>

      <article className="mt-10 divide-y divide-brass-400/16 border-t border-brass-400/22 text-sm leading-relaxed text-parchment-300">
        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            1. Use of the Service
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            Plumbob Lineage is provided free of charge for personal, non-commercial use in viewing,
            organizing, and sharing family trees from your own <em>The Sims 4</em> save files. By
            using the site, you agree to use it lawfully and not attempt to disrupt, overload, or
            abuse any optional cloud sync or sharing endpoints.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            2. Your Content &amp; Backups
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            You retain full ownership of any portraits, lore notes, custom events, and family tree
            exports you create. Because local mode stores data inside your browser’s IndexedDB, you
            are responsible for periodically exporting{" "}
            <code className="font-mono text-xs text-brass-200">.plumbob.json</code> backups if you
            want guaranteed long-term preservation across browser resets or device changes.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            3. Public Share Links &amp; Acceptable Use
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            If you publish a public share link, you agree not to upload or share illegal, abusive,
            harassing, or infringing content (including portraits or notes containing harmful or
            non-consensual material). We reserve the right to remove public share snapshots or
            suspend cloud access that violates these rules or exceeds reasonable storage limits.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            4. No Warranty
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
            Plumbob Lineage is provided &ldquo;as is&rdquo; without warranties of any kind.{" "}
            <em>The Sims 4</em> save format is proprietary and may change with future game patches
            or mods. While Plumbob Lineage only reads your{" "}
            <code className="font-mono text-xs">.save</code> files in read-only mode and never
            modifies them, you should always keep regular backups of your game saves.
          </p>
        </section>

        <section className="py-6 sm:grid sm:grid-cols-12 sm:gap-8">
          <h2 className="font-display text-base font-semibold text-parchment-50 sm:col-span-4">
            5. Updates to These Terms
          </h2>
          <p className="mt-2 sm:col-span-8 sm:mt-0">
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
