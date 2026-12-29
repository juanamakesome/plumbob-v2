// Interactive pan/zoom lineage canvas with Pairing-Group Hubs,
// edge type styling, Life & Death rebirth arcs, and generation lanes.

import { Maximize2, Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CARD_HEIGHT, type LayoutResult } from "@/canvas/layout";
import { SimCard } from "@/canvas/SimCard";
import { EDGE_TYPE_META, isParentEdgeType } from "@/model/helpers";
import type { RelationshipEdge } from "@/model/types";

interface TreeCanvasProps {
  layout: LayoutResult;
  allEdges: RelationshipEdge[];
  portraits: Record<string, string>;
  selectedSimId: string | null;
  jumpToSimId: { id: string; seq: number } | null;
  onSelectSim: (simId: string | null) => void;
  onToggleCollapse: (simId: string) => void;
  onFocusSim: (simId: string | null) => void;
}

const MIN_SCALE = 0.25;
const MAX_SCALE = 2.0;

export function TreeCanvas({
  layout,
  allEdges,
  portraits,
  selectedSimId,
  jumpToSimId,
  onSelectSim,
  onToggleCollapse,
  onFocusSim,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState({ x: 40, y: 40, scale: 0.9 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );
  const [isDragging, setIsDragging] = useState(false);

  const simsWithChildren = useMemo(() => {
    const set = new Set<string>();
    for (const e of allEdges) {
      if (isParentEdgeType(e.type)) set.add(e.sourceSimId);
    }
    return set;
  }, [allEdges]);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el || layout.nodes.length === 0) return;
    const rect = el.getBoundingClientRect();
    const scaleX = (rect.width - 64) / layout.width;
    const scaleY = (rect.height - 64) / layout.height;
    const scale = Math.max(MIN_SCALE, Math.min(1.05, Math.min(scaleX, scaleY)));
    const x = (rect.width - layout.width * scale) / 2;
    const y = Math.max(24, (rect.height - layout.height * scale) / 2);
    setTransform({ x, y, scale });
  }, [layout.height, layout.nodes.length, layout.width]);

  // Fit on initial mount / major layout changes
  useEffect(() => {
    fitToView();
  }, [fitToView]);

  // Smoothly jump to a requested Sim from the Quick-Jump sidebar
  useEffect(() => {
    if (!jumpToSimId) return;
    const el = containerRef.current;
    const node = layout.nodeMap.get(jumpToSimId.id);
    if (!el || !node) return;
    const rect = el.getBoundingClientRect();
    setTransform((prev) => {
      const targetScale = Math.max(0.85, Math.min(1.15, prev.scale));
      return {
        scale: targetScale,
        x: rect.width / 2 - node.cx * targetScale,
        y: rect.height / 2 - node.cy * targetScale,
      };
    });
  }, [jumpToSimId, layout.nodeMap]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;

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
    if (e.button !== 0) return;
    // Ignore clicks on buttons/cards
    if ((e.target as HTMLElement).closest("button")) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: transform.x,
      origY: transform.y,
    };
    setIsDragging(true);
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setTransform((prev) => ({
      ...prev,
      x: drag.origX + (e.clientX - drag.startX),
      y: drag.origY + (e.clientY - drag.startY),
    }));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    try {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const zoomBy = (factor: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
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

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={() => onSelectSim(null)}
      className={`relative h-full w-full overflow-hidden bg-stone-950 ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        backgroundImage: "radial-gradient(rgba(120, 113, 108, 0.22) 1px, transparent 1px)",
        backgroundSize: `${24 * transform.scale}px ${24 * transform.scale}px`,
        backgroundPosition: `${transform.x}px ${transform.y}px`,
      }}
    >
      {layout.nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center text-sm text-stone-400">
          No Sims match the current filters.
        </div>
      ) : (
        <div
          style={{
            transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            transformOrigin: "0 0",
            width: layout.width,
            height: layout.height,
          }}
          className="relative"
        >
          {/* Multi-household / multi-dynasty cluster frames (2D grid view) */}
          {layout.clusters.map((cluster) => (
            <div
              key={cluster.id}
              style={{
                left: cluster.x,
                top: cluster.y,
                width: cluster.width,
                height: cluster.height,
              }}
              className="pointer-events-none absolute rounded-2xl border border-stone-800/90 bg-stone-900/25"
            >
              <div className="flex items-center justify-between border-b border-stone-800/70 px-4 py-2">
                <span className="truncate text-xs font-semibold tracking-wide text-stone-200">
                  {cluster.label}
                </span>
                <span className="ml-2 shrink-0 text-[10px] text-stone-500">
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
                className="pointer-events-none absolute rounded-md border border-stone-800 bg-stone-900/80 px-2 py-0.5 text-[11px] font-semibold tracking-wider text-stone-500 uppercase"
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
              return (
                <path
                  key={item.id}
                  d={item.path}
                  fill="none"
                  stroke={meta.stroke}
                  strokeWidth={
                    item.kind === "partner"
                      ? isHighlighted
                        ? 3.5
                        : 2.5
                      : isHighlighted
                        ? 2.8
                        : 1.8
                  }
                  strokeDasharray={meta.dash}
                  strokeOpacity={isHighlighted ? 1 : 0.65}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Life & Death rebirth arcs */}
            {layout.rebirthArcs.map((arc) => (
              <path
                key={arc.id}
                d={arc.path}
                fill="none"
                stroke="#fbbf24"
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeOpacity={0.85}
              />
            ))}

            {/* Pairing-Group Hubs (visually separates Partner A vs Partner B children) */}
            {layout.hubs.map((hub) => {
              const hubColor = hub.partnerEdge
                ? EDGE_TYPE_META[hub.partnerEdge.type].stroke
                : "#34d399";
              return (
                <g key={hub.id} transform={`translate(${hub.x}, ${hub.y})`}>
                  <circle
                    r={6}
                    fill="#1c1917"
                    stroke={hubColor}
                    strokeWidth={2}
                  />
                  <circle r={2.5} fill={hubColor} />
                </g>
              );
            })}
          </svg>

          {/* Interactive Sim cards */}
          {layout.nodes.map((node) => (
            <SimCard
              key={node.simId}
              node={node}
              portraitUrl={portraits[node.simId] ?? null}
              selected={node.simId === selectedSimId}
              hasChildren={simsWithChildren.has(node.simId)}
              onSelect={(id) => onSelectSim(id)}
              onToggleCollapse={onToggleCollapse}
              onFocus={(id) => onFocusSim(id || null)}
            />
          ))}
        </div>
      )}

      {/* Floating zoom controls + legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-4 right-4 flex items-center gap-1 rounded-xl border border-stone-800 bg-stone-900/90 p-1.5 shadow-lg backdrop-blur"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.85)}
          title="Zoom out"
          className="rounded-lg p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[3rem] text-center text-xs font-medium text-stone-300">
          {Math.round(transform.scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.18)}
          title="Zoom in"
          className="rounded-lg p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-stone-800" />
        <button
          type="button"
          onClick={fitToView}
          title="Fit tree to view"
          className="rounded-lg p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setTransform({ x: 40, y: 40, scale: 1 })}
          title="Reset 100%"
          className="rounded-lg p-1.5 text-stone-300 hover:bg-stone-800 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Compact edge legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-none absolute bottom-4 left-4 hidden items-center gap-3 rounded-xl border border-stone-800/80 bg-stone-900/85 px-3 py-1.5 text-[11px] text-stone-400 backdrop-blur md:flex"
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-pink-500" /> Spouse
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-amber-500" /> Affair
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 bg-emerald-400" /> Bio Parent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-sky-400" /> Adoptive
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3.5 border-t-2 border-dashed border-amber-400" /> Rebirth
        </span>
      </div>
    </div>
  );
}
