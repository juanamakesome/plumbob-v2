// Shared editorial navigation, footer, and heirloom scrapbook visual primitives.

import { ArrowUpRight, Menu, Sparkles, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { PublicRoute } from "@/shared/routeMeta";
import { PlumbobMark } from "@/ui/PlumbobMark";
import { ThemeSwitcher } from "@/ui/ThemeSwitcher";

export type { PublicRoute };

interface SiteShellProps {
  currentPath: string;
  onNavigate: (path: PublicRoute, hash?: string) => void;
  onLoadDemo: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { path: PublicRoute; label: string }[] = [
  { path: "/", label: "Home" },
  { path: "/guide", label: "Guide & FAQ" },
  { path: "/changelog", label: "Changelog" },
  { path: "/about", label: "About" },
  { path: "/contact", label: "Contact" },
];

export function SiteShell({
  currentPath,
  onNavigate,
  onLoadDemo,
  children,
}: SiteShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: PublicRoute,
    hash?: string,
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path, hash);
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-velvet-950 text-parchment-100">
      {/* Subtle archival ambient wash (theme-aware) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            "radial-gradient(60% 38% at 50% 0%, color-mix(in srgb, var(--color-plumbob-400) 5%, transparent) 0%, transparent 72%), radial-gradient(35% 30% at 92% 14%, color-mix(in srgb, var(--color-brass-400) 5%, transparent) 0%, transparent 70%)",
        }}
      />

      {/* Editorial Masthead */}
      <header className="sticky top-0 z-40 border-b border-brass-400/22 bg-velvet-950/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, "/")}
            className="group flex items-center gap-2.5"
          >
            <PlumbobMark size="sm" animated />
            <div className="flex items-center gap-2.5">
              <span className="font-display text-lg font-semibold tracking-tight text-parchment-50 transition group-hover:text-plumbob-200">
                Plumbob Lineage
              </span>
              <span className="hidden h-3.5 w-px bg-brass-400/25 sm:inline-block" />
              <span className="hidden font-mono text-[10px] tracking-[0.18em] text-brass-300 uppercase sm:inline">
                Edition II
              </span>
            </div>
          </a>

          {/* Desktop editorial tab links */}
          <nav className="hidden h-16 items-center gap-2 md:flex" aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`inline-flex h-16 items-center border-b-2 px-3 text-xs font-medium transition ${
                    active
                      ? "border-plumbob-400 text-parchment-50"
                      : "border-transparent text-parchment-300 hover:border-brass-400/40 hover:text-parchment-50"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Desktop CTA & Theme Switcher */}
          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeSwitcher />
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-brass-400/40 bg-velvet-900 px-3.5 py-2 text-xs font-semibold text-brass-200 transition hover:border-brass-300/70 hover:bg-velvet-850"
            >
              <Sparkles className="h-3.5 w-3.5 text-plumbob-400" />
              Try Demo Tree
            </button>
          </div>

          {/* Mobile controls */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeSwitcher compact />
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-[3px] border border-brass-400/25 bg-velvet-900 p-2 text-parchment-200"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-brass-400/18 bg-velvet-900 px-5 py-4 md:hidden">
            <div className="flex flex-col divide-y divide-brass-400/14">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`py-2.5 text-sm font-medium ${
                    currentPath === item.path
                      ? "text-plumbob-200"
                      : "text-parchment-200 hover:text-parchment-50"
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLoadDemo();
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Explore Ravencroft Demo Tree
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative flex-1">{children}</main>

      {/* Archival Colophon Footer */}
      <footer className="editorial-double-rule relative mt-20 bg-velvet-900/55">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lg:col-span-2">
              <div className="flex items-center gap-2.5">
                <PlumbobMark size="sm" />
                <span className="font-display text-base font-semibold text-parchment-50">
                  Plumbob Lineage
                </span>
              </div>
              <p className="mt-3 max-w-md text-xs leading-relaxed text-parchment-400">
                A free, local-first heirloom family tree scrapbook and second-monitor companion for
                The Sims 4. Built to preserve generations of stories, occult bloodlines, and culled
                ancestors directly in your browser.
              </p>
              <p className="mt-4 flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-plumbob-400" />
                Local DBPF Parser · Zero Uploads · No Account Required
              </p>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold tracking-wider text-brass-300 uppercase">
                Explore
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-parchment-300">
                <li>
                  <a
                    href="/"
                    onClick={(e) => handleLinkClick(e, "/")}
                    className="transition hover:text-plumbob-300"
                  >
                    Open a Save File
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onLoadDemo}
                    className="transition hover:text-plumbob-300"
                  >
                    Interactive Demo Dynasty
                  </button>
                </li>
                <li>
                  <a
                    href="/guide"
                    onClick={(e) => handleLinkClick(e, "/guide")}
                    className="transition hover:text-plumbob-300"
                  >
                    User Guide &amp; FAQ
                  </a>
                </li>
                <li>
                  <a
                    href="/plum-tree-app-alternative"
                    onClick={(e) => handleLinkClick(e, "/plum-tree-app-alternative")}
                    className="transition hover:text-plumbob-300"
                  >
                    Plum Tree App Alternative
                  </a>
                </li>
                <li>
                  <a
                    href="/sims-4-legacy-challenge-tracker"
                    onClick={(e) => handleLinkClick(e, "/sims-4-legacy-challenge-tracker")}
                    className="transition hover:text-plumbob-300"
                  >
                    Legacy Challenge Tracker
                  </a>
                </li>
                <li>
                  <a
                    href="/changelog"
                    onClick={(e) => handleLinkClick(e, "/changelog")}
                    className="transition hover:text-plumbob-300"
                  >
                    Changelog
                  </a>
                </li>
                <li>
                  <a
                    href="/about"
                    onClick={(e) => handleLinkClick(e, "/about")}
                    className="transition hover:text-plumbob-300"
                  >
                    About &amp; Colophon
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold tracking-wider text-brass-300 uppercase">
                Legal &amp; Trust
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-parchment-300">
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleLinkClick(e, "/privacy")}
                    className="transition hover:text-plumbob-300"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => handleLinkClick(e, "/terms")}
                    className="transition hover:text-plumbob-300"
                  >
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a
                    href="/guide#troubleshooting"
                    onClick={(e) => handleLinkClick(e, "/guide", "#troubleshooting")}
                    className="inline-flex items-center gap-1 transition hover:text-plumbob-300"
                  >
                    Save File Troubleshooting
                    <ArrowUpRight className="h-3 w-3 opacity-60" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/juanamakesome/plumbob-v2"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-plumbob-300"
                  >
                    Open Source on GitHub
                    <ArrowUpRight className="h-3 w-3 opacity-60" />
                  </a>
                </li>
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => handleLinkClick(e, "/contact")}
                    className="transition hover:text-plumbob-300"
                  >
                    Contact
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:hello@plumboblineage.com"
                    className="transition hover:text-plumbob-300"
                  >
                    hello@plumboblineage.com
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-brass-400/12 pt-6 text-[11px] text-parchment-500 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Fan-made community tool. Not affiliated with, endorsed by, or sponsored by Electronic
              Arts Inc. or Maxis. <em>The Sims</em> and <em>Plumbob</em> are trademarks of
              Electronic Arts Inc.
            </p>
            <p className="shrink-0 font-mono text-[10px] text-parchment-500">
              Plumbob Lineage v2
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * Heirloom brass corner brackets for crisp archival folio plates and photo mounts.
 */
export function BrassPhotoCorners({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className="absolute top-1.5 left-1.5 h-3 w-3 border-t border-l border-brass-400/60" />
      <span className="absolute top-1.5 right-1.5 h-3 w-3 border-t border-r border-brass-400/60" />
      <span className="absolute bottom-1.5 left-1.5 h-3 w-3 border-b border-l border-brass-400/60" />
      <span className="absolute right-1.5 bottom-1.5 h-3 w-3 border-r border-b border-brass-400/60" />
    </div>
  );
}
