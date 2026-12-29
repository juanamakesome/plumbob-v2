// Interactive pan/zoom lineage canvas with Pairing-Group Hubs,
// smooth camera glide on jumps/fits, animated edge highlights, and Heirloom Velvet atmosphere.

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
  const [smoothCamera, setSmoothCamera] = useState(false);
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

  // Fit on initial mount / major layout changes (instant to avoid jarring load sweep)
  useEffect(() => {
    fitToView(false);
  }, [fitToView]);

  // Smoothly glide camera to a requested Sim from the Quick-Jump sidebar or Companion
  useEffect(() => {
    if (!jumpToSimId) return;
    const el = containerRef.current;
    const node = layout.nodeMap.get(jumpToSimId.id);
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
  }, [jumpToSimId, layout.nodeMap]);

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
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button")) return;
    setSmoothCamera(false);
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

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onClick={() => onSelectSim(null)}
      className={`relative h-full w-full overflow-hidden bg-velvet-950 ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      style={{
        backgroundImage:
          "radial-gradient(rgba(204, 168, 104, 0.16) 1px, transparent 1px), radial-gradient(60% 50% at 50% 0%, rgba(51, 216, 142, 0.05) 0%, transparent 75%)",
        backgroundSize: `${26 * transform.scale}px ${26 * transform.scale}px, 100% 100%`,
        backgroundPosition: `${transform.x}px ${transform.y}px, 0 0`,
      }}
    >
      {layout.nodes.length === 0 ? (
        <div className="flex h-full items-center justify-center text-sm text-parchment-400">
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
              className="pointer-events-none absolute rounded-2xl border border-brass-400/18 bg-velvet-900/35 shadow-inner"
            >
              <div className="flex items-center justify-between border-b border-brass-400/14 px-4 py-2">
                <span className="font-display truncate text-xs font-semibold tracking-wide text-brass-200">
                  {cluster.label}
                </span>
                <span className="ml-2 shrink-0 text-[10px] font-medium text-parchment-400">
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
                className="font-display pointer-events-none absolute rounded-full border border-brass-400/25 bg-velvet-900/90 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-brass-300"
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

            {/* Life & Death rebirth arcs */}
            {layout.rebirthArcs.map((arc) => (
              <path
                key={arc.id}
                d={arc.path}
                fill="none"
                stroke="#e2c58e"
                strokeWidth={2}
                strokeDasharray="6 4"
                strokeOpacity={0.85}
                className="animate-edge-flow"
              />
            ))}

            {/* Pairing-Group Hubs (velvet & brass jewel pins) */}
            {layout.hubs.map((hub) => {
              const hubColor = hub.partnerEdge
                ? EDGE_TYPE_META[hub.partnerEdge.type].stroke
                : "#33d88e";
              return (
                <g key={hub.id} transform={`translate(${hub.x}, ${hub.y})`}>
                  <circle r={6.5} fill="#090e0c" stroke={hubColor} strokeWidth={1.8} />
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

      {/* Floating glassmorphic zoom controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute right-4 bottom-4 flex items-center gap-1 rounded-xl border border-brass-400/22 bg-velvet-900/88 p-1.5 shadow-xl shadow-black/50 backdrop-blur-md"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.85)}
          title="Zoom out"
          className="rounded-lg p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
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
          className="rounded-lg p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="mx-1 h-4 w-px bg-brass-400/20" />
        <button
          type="button"
          onClick={() => fitToView(true)}
          title="Fit tree to view"
          className="rounded-lg p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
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
          className="rounded-lg p-1.5 text-parchment-300 transition hover:bg-velvet-800 hover:text-parchment-50"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Compact edge legend */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="pointer-events-none absolute bottom-4 left-4 hidden items-center gap-3.5 rounded-xl border border-brass-400/20 bg-velvet-900/85 px-3.5 py-2 text-[11px] text-parchment-300 shadow-lg backdrop-blur-md md:flex"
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
