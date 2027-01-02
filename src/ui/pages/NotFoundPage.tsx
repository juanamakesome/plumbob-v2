// Crisp archival Catalog Errata 404 page.

import { ArrowLeft, Compass, Sparkles } from "lucide-react";
import { BrassPhotoCorners, type PublicRoute } from "@/ui/SiteShell";

interface NotFoundPageProps {
  path: string;
  onNavigate: (path: PublicRoute) => void;
  onLoadDemo: () => void;
}

export function NotFoundPage({ path, onNavigate, onLoadDemo }: NotFoundPageProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-5 py-24 text-center sm:px-8">
      <div className="scrapbook-plate relative w-full rounded-[4px] border border-brass-400/28 p-8 sm:p-10">
        <BrassPhotoCorners />
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[3px] border border-brass-400/32 bg-velvet-950 text-brass-300">
          <Compass className="h-5 w-5" />
        </div>
        <p className="mt-4 font-mono text-[11px] tracking-[0.18em] text-brass-300 uppercase">
          Catalog Errata · 404
        </p>
        <h1 className="font-display mt-2 text-2xl font-semibold text-parchment-50 sm:text-3xl">
          This page was culled from the archive.
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-parchment-400">
          No chronicle page exists at <code className="font-mono text-parchment-200">{path}</code>.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return Home
          </button>
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 rounded-[3px] border border-brass-400/35 bg-velvet-950/80 px-4 py-2.5 text-xs font-semibold text-parchment-200 transition hover:border-brass-300/65"
          >
            <Sparkles className="h-3.5 w-3.5 text-plumbob-400" />
            Open Demo Tree
          </button>
        </div>
      </div>
    </div>
  );
}
