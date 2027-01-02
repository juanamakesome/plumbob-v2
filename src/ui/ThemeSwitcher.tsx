// Theme definitions, persistence, and compact archival swatch switcher.

import { Check, Palette } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type ThemeId =
  | "velvet"
  | "ravenwood"
  | "sulani"
  | "parchment"
  | "cb-dark"
  | "cb-light";

export interface ThemeOption {
  id: ThemeId;
  name: string;
  tagline: string;
  swatches: [string, string, string];
}

export const THEMES: ThemeOption[] = [
  {
    id: "velvet",
    name: "Heirloom Velvet",
    tagline: "Forest obsidian & antique brass",
    swatches: ["#090e0c", "#cca868", "#33d88e"],
  },
  {
    id: "ravenwood",
    name: "Ravenwood Midnight",
    tagline: "Gothic plum & moonlight silver",
    swatches: ["#0d0a14", "#d6a4c9", "#9f7aea"],
  },
  {
    id: "sulani",
    name: "Sulani Twilight",
    tagline: "Deep lagoon & sunlit gold",
    swatches: ["#071216", "#e0b36e", "#2dd4bf"],
  },
  {
    id: "parchment",
    name: "Cottage Parchment",
    tagline: "Warm light archival scrapbook",
    swatches: ["#f5efe2", "#9a7138", "#158052"],
  },
  {
    id: "cb-dark",
    name: "Cobalt & Amber",
    tagline: "Color-blind safe dark (Okabe-Ito)",
    swatches: ["#090e17", "#e69f00", "#56b4e9"],
  },
  {
    id: "cb-light",
    name: "Blueprint Ivory",
    tagline: "Color-blind safe light (Okabe-Ito)",
    swatches: ["#f7f8fa", "#d55e00", "#0072b2"],
  },
];

const STORAGE_KEY = "plumbob_theme";

function isValidTheme(value: string | null): value is ThemeId {
  return (
    value === "velvet" ||
    value === "ravenwood" ||
    value === "sulani" ||
    value === "parchment" ||
    value === "cb-dark" ||
    value === "cb-light"
  );
}

export function getSavedTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidTheme(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return "velvet";
}

export function applyTheme(theme: ThemeId): void {
  if (theme === "velvet") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", theme);
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

interface ThemeSwitcherProps {
  compact?: boolean;
}

export function ThemeSwitcher({ compact = false }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = THEMES.find((t) => t.id === theme) ?? THEMES[0]!;

  const handleSelect = (next: ThemeId) => {
    setTheme(next);
    applyTheme(next);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={`Theme: ${current.name}`}
        className={`inline-flex items-center gap-1.5 rounded-[3px] border text-xs font-medium transition ${
          compact ? "px-2 py-1.5" : "px-2.5 py-2"
        } ${
          open
            ? "border-brass-400/55 bg-velvet-800 text-brass-200"
            : compact
              ? "border-transparent bg-transparent text-parchment-300 hover:bg-velvet-800/80 hover:text-parchment-50"
              : "border-brass-400/25 bg-velvet-900 text-parchment-200 hover:border-brass-400/50 hover:text-parchment-50"
        }`}
      >
        <Palette className="h-3.5 w-3.5 text-brass-300" />
        <span className="hidden items-center gap-1 sm:inline-flex">
          <span
            className="h-2.5 w-2.5 rounded-[2px] border border-parchment-50/30"
            style={{ backgroundColor: current.swatches[2] }}
          />
          {!compact && <span className="hidden lg:inline">{current.name.split(" ")[0]}</span>}
        </span>
      </button>

      {open && (
        <div className="animate-popover-in heirloom-surface absolute right-0 z-50 mt-2 w-60 rounded-[4px] border border-brass-400/30 p-1.5 shadow-2xl">
          <p className="border-b border-brass-400/15 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
            Folio Theme
          </p>
          <div className="mt-1 space-y-0.5">
            {THEMES.map((item) => {
              const active = item.id === theme;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-[3px] border-l-2 px-2.5 py-2 text-left transition ${
                    active
                      ? "border-l-plumbob-400 bg-velvet-800/95"
                      : "border-l-transparent hover:bg-velvet-850"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-display text-xs font-semibold text-parchment-50">
                      {item.name}
                    </p>
                    <p className="truncate text-[10px] text-parchment-400">{item.tagline}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="h-3 w-3 rounded-[2px] border border-parchment-100/25"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    {active && <Check className="ml-0.5 h-3.5 w-3.5 text-plumbob-400" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
