// Interactive pan/zoom lineage canvas with Pairing-Group Hubs,
// smooth camera glide on jumps/fits, animated edge highlights, and Heirloom Velvet atmosphere.

import { Map as MapIcon, Maximize2, Minus, MousePointerClick, Plus, RotateCcw, Sparkles, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CARD_HEIGHT, CARD_WIDTH, type LayoutHub, type LayoutResult } from "@/canvas/layout";
import { SimCard } from "@/canvas/SimCard";
import {
  AGE_STAGE_OPTIONS,
  EDGE_TYPE_META,
  isParentEdgeType,
  OCCULT_STYLE,
  type CreateSimInput,
} from "@/model/helpers";
import type { RelationshipEdge } from "@/model/types";

const OCCULT_KEYS = Object.keys(OCCULT_STYLE);

interface TreeCanvasProps {
  layout: LayoutResult;
  allEdges: RelationshipEdge[];
  portraits: Record<string, string>;
  totalSimCount: number;
  readOnly?: boolean;
  selectedSimId: string | null;
  jumpToSimId: { id: string; seq: number } | null;
  onSelectSim: (simId: string | null) => void;
  onToggleCollapse: (simId: string) => void;
  onFocusSim: (simId: string | null) => void;
  onAddFounder?: (input: CreateSimInput) => void;
  onAddChildToHub?: (parentIds: string[], name: string) => void;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 2.0;

export function TreeCanvas({
  layout,
  allEdges,
  portraits,
  totalSimCount,
  readOnly = false,
  selectedSimId,
  jumpToSimId,
  onSelectSim,
  onToggleCollapse,
  onFocusSim,
  onAddFounder,
  onAddChildToHub,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 40, y: 40, scale: 0.9 });
  const [smoothCamera, setSmoothCamera] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{
    startDist: number;
    startScale: number;
    startMidX: number;
    startMidY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [activeHub, setActiveHub] = useState<LayoutHub | null>(null);
  const [hubChildName, setHubChildName] = useState("");
  const [addingHubChild, setAddingHubChild] = useState(false);
  const [founderName, setFounderName] = useState("");
  const [founderAge, setFounderAge] = useState<number>(16);
  const [founderOccult, setFounderOccult] = useState<string>("");
  const [hintDismissed, setHintDismissed] = useState(false);
  const [minimapOpen, setMinimapOpen] = useState(true);
  const [viewportSize, setViewportSize] = useState({ width: 1920, height: 1080 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const simsWithChildren = useMemo(() => {
    const set = new Set<string>();
    for (const e of allEdges) {
      if (isParentEdgeType(e.type)) set.add(e.sourceSimId);
    }
    return set;
  }, [allEdges]);

  const fitToView = useCallback(
    (animate = true) => {
      const el = containerRef.current;
      if (!el || layout.nodes.length === 0) return;
      const rect = el.getBoundingClientRect();
      const scaleX = (rect.width - 64) / layout.width;
      const scaleY = (rect.height - 64) / layout.height;
      const scale = Math.max(MIN_SCALE, Math.min(1.05, Math.min(scaleX, scaleY)));
      const x = (rect.width - layout.width * scale) / 2;
      const y = Math.max(24, (rect.height - layout.height * scale) / 2);
      setSmoothCamera(animate);
      setTransform({ x, y, scale });
    },
    [layout.height, layout.nodes.length, layout.width],
  );

  const visibleSimIdsKey = useMemo(
    () => layout.nodes.map((n) => n.simId).join(","),
    [layout.nodes],
  );

  // Fit on initial mount / major layout changes (instant to avoid jarring load sweep)
  useEffect(() => {
    setActiveHub(null);
    setAddingHubChild(false);
    setHubChildName("");
    fitToView(false);
  }, [fitToView, visibleSimIdsKey]);

  const centerOnSim = useCallback(
    (simId: string) => {
      const el = containerRef.current;
      const node = layout.nodeMap.get(simId);
      if (!el || !node) return;
      const rect = el.getBoundingClientRect();
      setSmoothCamera(true);
      setTransform((prev) => {
        const targetScale = Math.max(0.88, Math.min(1.15, prev.scale));
        return {
          scale: targetScale,
          x: rect.width / 2 - node.cx * targetScale,
          y: rect.height / 2 - node.cy * targetScale,
        };
      });
    },
    [layout.nodeMap],
  );

  // Smoothly glide camera to a requested Sim from the Quick-Jump sidebar or Companion
  useEffect(() => {
    if (!jumpToSimId) return;
    centerOnSim(jumpToSimId.id);
  }, [jumpToSimId, centerOnSim]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;

    setSmoothCamera(false);
    setTransform((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cursorX - (cursorX - prev.x) * ratio,
        y: cursorY - (cursorY - prev.y) * ratio,
      };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, [data-canvas-interactive='true']")) return;

    const pointers = activePointersRef.current;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setSmoothCamera(false);

    if (pointers.size === 2) {
      // Begin two-finger pinch-to-zoom
      const pts = Array.from(pointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      dragRef.current = null;
      setIsDragging(true);
      setActiveHub(null);
      suppressNextClickRef.current = true;
      pinchRef.current = {
        startDist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        startScale: transform.scale,
        startMidX: (p1.x + p2.x) / 2,
        startMidY: (p1.y + p2.y) / 2,
        origX: transform.x,
        origY: transform.y,
      };
      try {
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      return;
    }

    if (pointers.size === 1) {
      pinchRef.current = null;
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: transform.x,
        origY: transform.y,
        moved: false,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pointers = activePointersRef.current;
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger pinch zoom & pan
    if (pointers.size === 2 && pinchRef.current) {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const pts = Array.from(pointers.values());
      const p1 = pts[0]!;
      const p2 = pts[1]!;
      const currDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const currMidX = (p1.x + p2.x) / 2 - rect.left;
      const currMidY = (p1.y + p2.y) / 2 - rect.top;
      const startMidX = pinchRef.current.startMidX - rect.left;
      const startMidY = pinchRef.current.startMidY - rect.top;

      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, pinchRef.current.startScale * (currDist / pinchRef.current.startDist)),
      );
      const ratio = nextScale / pinchRef.current.startScale;
      const nextX = currMidX - (startMidX - pinchRef.current.origX) * ratio;
      const nextY = currMidY - (startMidY - pinchRef.current.origY) * ratio;

      setTransform({ x: nextX, y: nextY, scale: nextScale });
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      setIsDragging(true);
      setActiveHub(null);
      try {
        (e.currentTarget as HTMLDivElement).setPointerCapture(drag.pointerId);
      } catch {
        // ignore
      }
    }
    setTransform((prev) => ({
      ...prev,
      x: drag.origX + dx,
      y: drag.origY + dy,
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const pointers = activePointersRef.current;
    pointers.delete(e.pointerId);

    if (pinchRef.current && pointers.size < 2) {
      pinchRef.current = null;
      if (pointers.size === 1) {
        const [remId, remPos] = Array.from(pointers.entries())[0]!;
        dragRef.current = {
          pointerId: remId,
          startX: remPos.x,
          startY: remPos.y,
          origX: transform.x,
          origY: transform.y,
          moved: true,
        };
        return;
      }
      setIsDragging(false);
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (drag.moved) {
      suppressNextClickRef.current = true;
      setIsDragging(false);
      try {
        (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleCanvasClick = () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    setActiveHub(null);
    onSelectSim(null);
  };

  const zoomBy = (factor: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setSmoothCamera(true);
    setTransform((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      return {
        scale: nextScale,
        x: cx - (cx - prev.x) * ratio,
        y: cy - (cy - prev.y) * ratio,
      };
    });
  };

  // Unique generation Y positions for lane labels
  const genLanes = useMemo(() => {
    const map = new Map<number, number>();
    for (const n of layout.nodes) {
      if (!map.has(n.generation)) map.set(n.generation, n.y);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [layout.nodes]);

  // Viewport-cull SimCards on large trees (>200 Sims) for smooth pan/zoom
  const visibleNodes = useMemo(() => {
    if (layout.nodes.length <= 200) return layout.nodes;
    const margin = 400;
    const minX = -transform.x / transform.scale - margin;
    const maxX = (-transform.x + viewportSize.width) / transform.scale + margin;
    const minY = -transform.y / transform.scale - margin;
    const maxY = (-transform.y + viewportSize.height) / transform.scale + margin;
    return layout.nodes.filter(
      (n) =>
        n.simId === selectedSimId ||
        n.isFocused ||
        (n.x + CARD_WIDTH >= minX &&
          n.x <= maxX &&
          n.y + CARD_HEIGHT >= minY &&
          n.y <= maxY),
    );
  }, [layout.nodes, selectedSimId, transform.scale, transform.x, transform.y, viewportSize.height, viewportSize.width]);

  const handleCanvasKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
      return;
    }
    const step = 80;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSmoothCamera(false);
      setTransform((p) => ({ ...p, x: p.x + step }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSmoothCamera(false);
      setTransform((p) => ({ ...p, x: p.x - step }));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSmoothCamera(false);
      setTransform((p) => ({ ...p, y: p.y + step }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSmoothCamera(false);
      setTransform((p) => ({ ...p, y: p.y - step }));
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomBy(1.18);
    } else if (e.key === "-") {
      e.preventDefault();
      zoomBy(0.85);
    } else if (e.key === "0") {
      e.preventDefault();
      fitToView(true);
    } else if (e.key === "Escape") {
      setActiveHub(null);
      onSelectSim(null);
    }
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      aria-label="Interactive family tree canvas"
      onKeyDown={handleCanvasKeyDown}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={handleCanvasClick}
      className={`relative h-full w-full touch-none overflow-hidden bg-velvet-950 focus:outline-none ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        backgroundImage:
          "radial-gradient(var(--dot-grid-color) 1px, transparent 1px), radial-gradient(60% 50% at 50% 0%, color-mix(in srgb, var(--color-plumbob-400) 5%, transparent) 0%, transparent 75%)",
        backgroundSize: `${26 * transform.scale}px ${26 * transform.scale}px, 100% 100%`,
        backgroundPosition: `${transform.x}px ${transform.y}px, 0 0`,
      }}
    >
      {layout.nodes.length === 0 ? (
        totalSimCount === 0 && !readOnly && onAddFounder ? (
          <div
            data-canvas-interactive="true"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full items-center justify-center p-4"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!founderName.trim()) return;
                onAddFounder({
                  name: founderName.trim(),
                  age: founderAge,
                  occult: founderOccult || null,
                  lineageBadges: ["legacy_heir"],
                });
                setFounderName("");
                setFounderAge(16);
                setFounderOccult("");
              }}
              className="scrapbook-plate w-full max-w-md rounded-[4px] border border-brass-400/32 p-6 shadow-2xl shadow-black/60"
            >
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-plumbob-300 uppercase">
                <Sparkles className="h-3 w-3" />
                Blank Folio
              </div>
              <h2 className="font-display mt-2.5 text-xl font-semibold text-parchment-50">
                Add your Founder Sim
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-parchment-400">
                Name your first Sim to place them on the canvas. From their card you can add
                partners, children, parents, portraits, traits, and lore.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                    Sim Name
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={founderName}
                    onChange={(e) => setFounderName(e.target.value)}
                    placeholder="e.g. Bella Goth, Mortimer Goth..."
                    className="folio-field mt-1 w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                      Life Stage
                    </label>
                    <select
                      value={founderAge}
                      onChange={(e) => setFounderAge(Number(e.target.value))}
                      className="folio-field mt-1 w-full px-2.5 py-2 text-xs"
                    >
                      {AGE_STAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] tracking-[0.14em] text-brass-300 uppercase">
                      Occult
                    </label>
                    <select
                      value={founderOccult}
                      onChange={(e) => setFounderOccult(e.target.value)}
                      className="folio-field mt-1 w-full px-2.5 py-2 text-xs"
                    >
                      <option value="">Human</option>
                      {OCCULT_KEYS.map((occ) => (
                        <option key={occ} value={occ}>
                          {OCCULT_STYLE[occ]!.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={!founderName.trim()}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-[3px] bg-plumbob-400 px-4 py-2.5 text-xs font-semibold tracking-wide text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
              >
                <UserPlus className="h-4 w-4" />
                Add Founder Sim
              </button>
            </form>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-parchment-400">
            No Sims match the current filters.
          </div>
        )
      ) : (
        <div
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
            width: layout.width,
            height: layout.height,
          }}
          className={`relative ${
            smoothCamera ? "transition-transform duration-300 ease-out" : ""
          }`}
        >
          {/* Multi-household / multi-dynasty cluster mats (2D grid view) */}
          {layout.clusters.map((cluster) => (
            <div
              key={cluster.id}
              style={{
                left: cluster.x,
                top: cluster.y,
                width: cluster.width,
                height: cluster.height,
              }}
              className="pointer-events-none absolute rounded-[4px] border border-brass-400/20 bg-velvet-900/35"
            >
              <div className="flex items-center justify-between border-b border-brass-400/16 px-4 py-2">
                <span className="font-display truncate text-xs font-semibold tracking-wide text-brass-200">
                  {cluster.label}
                </span>
                <span className="ml-2 shrink-0 font-mono text-[10px] font-medium text-parchment-400">
                  {cluster.simCount} Sim{cluster.simCount === 1 ? "" : "s"}
                  {cluster.generationCount > 1 ? ` · ${cluster.generationCount} Gen` : ""}
                </span>
              </div>
            </div>
          ))}

          {/* Generation labels (only shown in single-dynasty mode) */}
          {layout.clusters.length === 0 &&
            genLanes.map(([gen, y]) => (
              <div
                key={gen}
                style={{ left: 16, top: y + CARD_HEIGHT / 2 - 12 }}
                className="pointer-events-none absolute rounded-[2px] border border-brass-400/24 border-l-2 border-l-brass-400 bg-velvet-900/95 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-brass-300 uppercase"
              >
                Gen {gen + 1}
              </div>
            ))}

          {/* SVG edges, pairing hubs, and rebirth arcs */}
          <svg
            width={layout.width}
            height={layout.height}
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            {/* Standard relationship edges */}
            {layout.edges.map((item) => {
              const meta = EDGE_TYPE_META[item.edge.type];
              const isHighlighted =
                selectedSimId !== null &&
                (item.edge.sourceSimId === selectedSimId ||
                  item.edge.targetSimId === selectedSimId);
              const isDimmed = selectedSimId !== null && !isHighlighted;
              return (
                <path
                  key={item.id}
                  d={item.path}
                  fill="none"
                  stroke={meta.stroke}
                  strokeWidth={
                    item.kind === "partner"
                      ? isHighlighted
                        ? 3.4
                        : 2.3
                      : isHighlighted
                        ? 2.8
                        : 1.75
                  }
                  strokeDasharray={meta.dash}
                  strokeOpacity={isHighlighted ? 1 : isDimmed ? 0.28 : 0.62}
                  strokeLinecap="round"
                  className={isHighlighted && meta.dash ? "animate-edge-flow" : ""}
                  style={{ transition: "stroke-opacity 180ms ease, stroke-width 180ms ease" }}
                />
              );
            })}

            {/* Life & Death rebirth arcs (clickable to jump to reborn Sim) */}
            {layout.rebirthArcs.map((arc) => (
              <g key={arc.id}>
                <path
                  d={arc.path}
                  fill="none"
                  stroke="#e2c58e"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  strokeOpacity={0.85}
                  className="animate-edge-flow"
                />
                <path
                  data-canvas-interactive="true"
                  d={arc.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    const targetId =
                      selectedSimId === arc.fromSimId ? arc.toSimId : arc.fromSimId;
                    setActiveHub(null);
                    onSelectSim(targetId);
                    centerOnSim(targetId);
                  }}
                >
                  <title>Soul Rebirth link — click to inspect</title>
                </path>
              </g>
            ))}

            {/* Pairing-Group Hubs (clickable velvet & brass jewel pins) */}
            {layout.hubs.map((hub) => {
              const hubColor = hub.partnerEdge
                ? EDGE_TYPE_META[hub.partnerEdge.type].stroke
                : "#33d88e";
              const isSelectedHub = activeHub?.id === hub.id;
              return (
                <g
                  key={hub.id}
                  data-canvas-interactive="true"
                  transform={`translate(${hub.x}, ${hub.y})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveHub((prev) => (prev?.id === hub.id ? null : hub));
                  }}
                  className="pointer-events-auto cursor-pointer"
                >
                  <circle r={14} fill="transparent" />
                  {isSelectedHub && (
                    <circle r={11} fill="none" stroke={hubColor} strokeOpacity={0.5} strokeWidth={1.5} />
                  )}
                  <circle r={6.5} fill="var(--color-velvet-950)" stroke={hubColor} strokeWidth={1.8} />
                  <circle r={2.5} fill={hubColor} />
                  <title>Click to inspect pairing</title>
                </g>
              );
            })}
          </svg>

          {/* Interactive Pairing Hub Popover */}
          {activeHub && (
            <div
              data-canvas-interactive="true"
              onClick={(e) => e.stopPropagation()}
              style={{
                left: activeHub.x,
                top: activeHub.y - 16,
              }}
              className="animate-popover-in heirloom-surface absolute z-20 w-56 -translate-x-1/2 -translate-y-full rounded-[4px] border border-brass-400/35 p-3 text-xs shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-brass-400/15 pb-1.5">
                <span className="font-mono text-[10px] font-semibold tracking-wider text-brass-300 uppercase">
                  {activeHub.partnerEdge
                    ? EDGE_TYPE_META[activeHub.partnerEdge.type].label
                    : "Parent Branch"}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveHub(null)}
                  className="rounded-[2px] p-0.5 text-parchment-400 hover:bg-velvet-800 hover:text-parchment-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              <div className="mt-2 space-y-1">
                {activeHub.parentIds.map((pid) => {
                  const pNode = layout.nodeMap.get(pid);
                  if (!pNode) return null;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => {
                        setActiveHub(null);
                        onSelectSim(pid);
                        centerOnSim(pid);
                      }}
                      className="flex w-full items-center justify-between rounded-[3px] px-2 py-1 text-left text-parchment-100 transition hover:bg-velvet-800 hover:text-plumbob-200"
                    >
                      <span className="font-display truncate font-medium">{pNode.sim.name}</span>
                      <span className="font-mono text-[9.5px] text-parchment-400 uppercase">
                        Inspect
                      </span>
                    </button>
                  );
                })}
              </div>
              {activeHub.childIds.length > 0 && (
                <p className="mt-2 border-t border-brass-400/12 pt-1.5 text-[10px] text-parchment-400">
                  {activeHub.childIds.length} child
                  {activeHub.childIds.length === 1 ? "" : "ren"} in this pairing branch
                </p>
              )}
              {!readOnly && onAddChildToHub && (
                <div className="mt-2 border-t border-brass-400/12 pt-2">
                  {addingHubChild ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!hubChildName.trim()) return;
                        onAddChildToHub(activeHub.parentIds, hubChildName.trim());
                        setHubChildName("");
                        setAddingHubChild(false);
                        setActiveHub(null);
                      }}
                      className="space-y-1.5"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={hubChildName}
                        onChange={(e) => setHubChildName(e.target.value)}
                        placeholder="Child's name..."
                        className="folio-field w-full px-2 py-1 text-[11px]"
                      />
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setAddingHubChild(false);
                            setHubChildName("");
                          }}
                          className="rounded-[2px] px-2 py-0.5 text-[10px] text-parchment-400 hover:text-parchment-100"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={!hubChildName.trim()}
                          className="rounded-[2px] bg-plumbob-400 px-2 py-0.5 text-[10px] font-semibold text-velvet-950 hover:bg-plumbob-300 disabled:opacity-40"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingHubChild(true)}
                      className="flex w-full items-center justify-center gap-1 rounded-[3px] border border-plumbob-400/40 bg-plumbob-500/10 px-2 py-1 text-[11px] font-semibold text-plumbob-200 transition hover:bg-plumbob-500/20"
                    >
                      <Plus className="h-3 w-3" />
                      Add Child to Pairing
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Interactive Sim cards */}
          {visibleNodes.map((node) => (
            <SimCard
              key={node.simId}
              node={node}
              portraitUrl={portraits[node.simId] ?? null}
              selected={node.simId === selectedSimId}
              hasChildren={simsWithChildren.has(node.simId)}
              onSelect={(id) => {
                setActiveHub(null);
                onSelectSim(id);
              }}
              onDoubleClick={(id) => {
                onSelectSim(id);
                centerOnSim(id);
              }}
              onToggleCollapse={onToggleCollapse}
              onFocus={(id) => onFocusSim(id || null)}
            />
          ))}
        </div>
      )}

      {/* Subtle onboarding hint strip when nothing is selected yet */}
      {!selectedSimId && !hintDismissed && layout.nodes.length > 0 && (
        <div
          data-canvas-interactive="true"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3.5 left-1/2 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 rounded-[3px] border border-brass-400/28 bg-velvet-900/95 px-3.5 py-1.5 text-[11px] text-parchment-200 shadow-lg"
        >
          <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-plumbob-400" />
          <span className="truncate sm:hidden">Tap any Sim or pin · Pinch to zoom</span>
          <span className="hidden sm:inline">
            Click any Sim card or jewel pin to inspect · Drag to pan · Scroll to zoom
          </span>
          <button
            type="button"
            aria-label="Dismiss hint"
            onClick={() => setHintDismissed(true)}
            className="ml-1 rounded-[2px] p-0.5 text-parchment-400 hover:bg-velvet-800 hover:text-parchment-100"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Collapsible Corner Minimap (desktop, >=5 Sims) */}
      {layout.nodes.length >= 5 && (
        <div
          data-canvas-interactive="true"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3.5 right-4 z-20 hidden flex-col items-end gap-1.5 sm:flex"
        >
          <button
            type="button"
            onClick={() => setMinimapOpen((v) => !v)}
            title={minimapOpen ? "Hide minimap" : "Show minimap"}
            className="inline-flex items-center gap-1 rounded-[3px] border border-brass-400/25 bg-velvet-900/95 px-2 py-1 font-mono text-[10px] font-medium text-parchment-300 shadow-md transition hover:border-brass-400/50 hover:text-parchment-50"
          >
            <MapIcon className="h-3 w-3 text-brass-300" />
            {minimapOpen ? "Hide Map" : "Map"}
          </button>

          {minimapOpen && (() => {
            const mapW = 160;
            const mapH = 104;
            const scaleM = Math.min(mapW / Math.max(1, layout.width), mapH / Math.max(1, layout.height));
            const offX = (mapW - layout.width * scaleM) / 2;
            const offY = (mapH - layout.height * scaleM) / 2;

            const viewWorldX = -transform.x / transform.scale;
            const viewWorldY = -transform.y / transform.scale;
            const viewWorldW = viewportSize.width / transform.scale;
            const viewWorldH = viewportSize.height / transform.scale;

            const jumpFromPointer = (clientX: number, clientY: number, rect: DOMRect) => {
              const mx = clientX - rect.left - offX;
              const my = clientY - rect.top - offY;
              const worldX = mx / scaleM;
              const worldY = my / scaleM;
              setSmoothCamera(false);
              setTransform((prev) => ({
                ...prev,
                x: viewportSize.width / 2 - worldX * prev.scale,
                y: viewportSize.height / 2 - worldY * prev.scale,
              }));
            };

            return (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  jumpFromPointer(e.clientX, e.clientY, rect);
                }}
                onPointerMove={(e) => {
                  if (e.buttons !== 1) return;
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  jumpFromPointer(e.clientX, e.clientY, rect);
                }}
                title="Click or drag to pan the tree"
                className="relative cursor-crosshair overflow-hidden rounded-[4px] border border-brass-400/28 bg-velvet-900/95 shadow-xl shadow-black/45"
                style={{ width: mapW, height: mapH }}
              >
                <svg width={mapW} height={mapH} className="block">
                  <g transform={`translate(${offX}, ${offY}) scale(${scaleM})`}>
                    {layout.edges.map((item) => (
                      <path
                        key={item.id}
                        d={item.path}
                        fill="none"
                        stroke="var(--color-brass-400)"
                        strokeOpacity={0.38}
                        strokeWidth={Math.max(4, 1 / scaleM)}
                      />
                    ))}
                    {layout.nodes.map((n) => {
                      const isPrimary =
                        n.simId === selectedSimId ||
                        n.isFocused ||
                        n.sim.lineageBadges.includes("legacy_heir");
                      const fill =
                        n.simId === selectedSimId
                          ? "var(--color-plumbob-400)"
                          : n.isFocused || n.sim.lineageBadges.includes("legacy_heir")
                            ? "var(--color-brass-300)"
                            : "var(--color-parchment-300)";
                      return (
                        <rect
                          key={n.simId}
                          x={n.x}
                          y={n.y}
                          width={CARD_WIDTH}
                          height={CARD_HEIGHT}
                          rx={4}
                          fill={fill}
                          fillOpacity={isPrimary ? 1 : 0.6}
                        />
                      );
                    })}
                    <rect
                      x={viewWorldX}
                      y={viewWorldY}
                      width={viewWorldW}
                      height={viewWorldH}
                      fill="var(--color-plumbob-400)"
                      fillOpacity={0.1}
                      stroke="var(--color-plumbob-400)"
                      strokeWidth={Math.max(10, 1.5 / scaleM)}
                      rx={4}
                    />
                  </g>
                </svg>
              </div>
            );
          })()}
        </div>
      )}

      {/* Crisp matte zoom controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-4 bottom-4 flex items-center gap-1 rounded-[4px] border border-brass-400/25 bg-velvet-900/95 p-1 shadow-xl shadow-black/45"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.85)}
          title="Zoom out"
          className="rounded-[2px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3.1rem] text-center font-mono text-xs font-medium text-parchment-200">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          title="Zoom in"
          className="rounded-[2px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-brass-400/20" />
        <button
          type="button"
          onClick={() => fitToView(true)}
          title="Fit tree to view"
          className="rounded-[2px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setSmoothCamera(true);
            setTransform({ x: 40, y: 40, scale: 1 });
          }}
          title="Reset 100%"
          className="rounded-[2px] p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Compact edge legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-none absolute bottom-4 left-4 hidden items-center gap-3.5 rounded-[4px] border border-brass-400/22 bg-velvet-900/95 px-3.5 py-2 text-[11px] text-parchment-300 shadow-lg md:flex"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-pink-400" /> Spouse
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-amber-400" /> Affair
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 rounded-full bg-emerald-400" /> Bio Parent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-sky-400" /> Adoptive
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-brass-300" /> Rebirth
        </span>
      </div>
    </div>
  );
}
