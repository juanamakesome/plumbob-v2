// Full Family Tree Poster PNG exporter.
// Renders the entire visible LayoutResult (clusters, edges, pairing hubs,
// rebirth arcs, Sim cards with portraits/callings/badges, and legend) onto an
// HTML5 <canvas> with safe HiDPI scaling. Dynamically imported on demand.

import { CARD_HEIGHT, CARD_WIDTH, type LayoutResult } from "@/canvas/layout";
import {
  EDGE_TYPE_META,
  formatAgeLabel,
  LINEAGE_BADGE_META,
  OCCULT_STYLE,
  SIM_STATUS_META,
  type LineageWorkspace,
} from "@/model/helpers";
import type { ExtractedSim } from "@/model/types";

const HEADER_H = 88;
const FOOTER_H = 44;
const DISPLAY_FONT = '"Fraunces Variable", Georgia, serif';
const SANS_FONT = '"Plus Jakarta Sans Variable", system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const OCCULT_HEX: Record<string, { border: string; bg: string; text: string }> = {
  vampire: { border: "#f43f5e", bg: "rgba(244, 63, 94, 0.2)", text: "#fecdd3" },
  spellcaster: { border: "#8b5cf6", bg: "rgba(139, 92, 246, 0.2)", text: "#ddd6fe" },
  mermaid: { border: "#06b6d4", bg: "rgba(6, 182, 212, 0.2)", text: "#a5f3fc" },
  werewolf: { border: "#f97316", bg: "rgba(249, 115, 22, 0.2)", text: "#fed7aa" },
  alien: { border: "#84cc16", bg: "rgba(132, 204, 22, 0.2)", text: "#d9f99d" },
  ghost: { border: "#38bdf8", bg: "rgba(56, 189, 248, 0.18)", text: "#bae6fd" },
  servo: { border: "#94a3b8", bg: "rgba(148, 163, 184, 0.2)", text: "#e2e8f0" },
  plantsim: { border: "#22c55e", bg: "rgba(34, 197, 94, 0.2)", text: "#bbf7d0" },
  fairy: { border: "#f472b6", bg: "rgba(244, 114, 182, 0.2)", text: "#fbcfe8" },
};

const STATUS_DOT: Record<ExtractedSim["status"], string> = {
  active: "#34d399",
  ghost_playable: "#22d3ee",
  deceased_archived: "#a8a29e",
  purged_from_save: "#fbbf24",
  offscreen_ancestor: "#c084fc",
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderFullTreePosterPng(
  workspace: LineageWorkspace,
  layout: LayoutResult,
): Promise<Blob> {
  const worldW = Math.max(960, Math.ceil(layout.width));
  const worldH = Math.max(520, Math.ceil(layout.height));
  const totalW = worldW;
  const totalH = HEADER_H + worldH + FOOTER_H;

  // Safe HiDPI scale capped so browser canvas max dimensions are never exceeded
  const maxDim = Math.max(totalW, totalH);
  const dpr = Math.max(0.5, Math.min(2, 8192 / maxDim));

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(totalW * dpr);
  canvas.height = Math.round(totalH * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.scale(dpr, dpr);

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, totalW, totalH);
  bg.addColorStop(0, "#090e0c");
  bg.addColorStop(0.55, "#101815");
  bg.addColorStop(1, "#0b1511");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, totalW, totalH);

  // Subtle brass dot grid
  ctx.fillStyle = "rgba(204, 168, 104, 0.14)";
  for (let gx = 24; gx < totalW; gx += 28) {
    for (let gy = HEADER_H + 16; gy < HEADER_H + worldH; gy += 28) {
      ctx.fillRect(gx, gy, 1.2, 1.2);
    }
  }

  // Header bar
  ctx.fillStyle = "rgba(16, 24, 21, 0.94)";
  ctx.fillRect(0, 0, totalW, HEADER_H);
  ctx.strokeStyle = "rgba(204, 168, 104, 0.25)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HEADER_H);
  ctx.lineTo(totalW, HEADER_H);
  ctx.stroke();

  // Plumbob emblem in header
  const px = 42;
  const py = HEADER_H / 2;
  ctx.beginPath();
  ctx.moveTo(px, py - 15);
  ctx.lineTo(px - 9, py);
  ctx.lineTo(px, py + 15);
  ctx.closePath();
  ctx.fillStyle = "#5eeea8";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(px, py - 15);
  ctx.lineTo(px + 9, py);
  ctx.lineTo(px, py + 15);
  ctx.closePath();
  ctx.fillStyle = "#1aa566";
  ctx.fill();

  ctx.fillStyle = "#f7f4ec";
  ctx.font = `700 28px ${DISPLAY_FONT}`;
  ctx.fillText(truncateText(ctx, workspace.profile.name, totalW - 340), 66, 46);

  ctx.fillStyle = "#b2aa9a";
  ctx.font = `500 13px ${SANS_FONT}`;
  ctx.fillText(
    `${layout.totalVisibleSims} Sims · ${Math.max(1, layout.generationCount)} Generation${layout.generationCount === 1 ? "" : "s"} · Plumbob Lineage`,
    66,
    68,
  );

  // Translate to tree world coordinates
  ctx.save();
  ctx.translate(0, HEADER_H);

  // Cluster mats (crisp 4px folio frames with header rule & right-aligned stats)
  for (const cluster of layout.clusters) {
    drawRoundedRect(ctx, cluster.x, cluster.y, cluster.width, cluster.height, 4);
    ctx.fillStyle = "rgba(16, 24, 21, 0.42)";
    ctx.fill();
    ctx.strokeStyle = "rgba(204, 168, 104, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = "rgba(204, 168, 104, 0.16)";
    ctx.beginPath();
    ctx.moveTo(cluster.x, cluster.y + 34);
    ctx.lineTo(cluster.x + cluster.width, cluster.y + 34);
    ctx.stroke();

    ctx.fillStyle = "#f2dfb9";
    ctx.font = `600 12px ${DISPLAY_FONT}`;
    ctx.fillText(truncateText(ctx, cluster.label, cluster.width - 130), cluster.x + 14, cluster.y + 22);

    ctx.textAlign = "right";
    ctx.fillStyle = "#878173";
    ctx.font = `500 10px ${MONO_FONT}`;
    const clusterMeta = `${cluster.simCount} Sim${cluster.simCount === 1 ? "" : "s"}${
      cluster.generationCount > 1 ? ` · ${cluster.generationCount} Gen` : ""
    }`;
    ctx.fillText(clusterMeta, cluster.x + cluster.width - 14, cluster.y + 21);
    ctx.textAlign = "left";
  }

  // Single-dynasty generation lane stamps
  if (layout.clusters.length === 0) {
    const genRows = new Map<number, number>();
    for (const n of layout.nodes) {
      if (!genRows.has(n.generation)) genRows.set(n.generation, n.y);
    }
    for (const [gen, rowY] of Array.from(genRows.entries()).sort((a, b) => a[0] - b[0])) {
      const gx = 16;
      const gy = rowY + CARD_HEIGHT / 2 - 12;
      drawRoundedRect(ctx, gx, gy, 54, 22, 2);
      ctx.fillStyle = "rgba(16, 24, 21, 0.95)";
      ctx.fill();
      ctx.strokeStyle = "rgba(204, 168, 104, 0.28)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = "#cca868";
      ctx.fillRect(gx, gy, 2, 22);

      ctx.fillStyle = "#e2c58e";
      ctx.font = `600 10px ${MONO_FONT}`;
      ctx.fillText(`GEN ${gen + 1}`, gx + 10, gy + 14.5);
    }
  }

  // Edges
  for (const item of layout.edges) {
    const meta = EDGE_TYPE_META[item.edge.type];
    ctx.save();
    ctx.strokeStyle = meta.stroke;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = item.kind === "partner" ? 2.4 : 1.85;
    ctx.lineCap = "round";
    if (meta.dash) {
      ctx.setLineDash(meta.dash.split(" ").map(Number));
    }
    ctx.stroke(new Path2D(item.path));
    ctx.restore();
  }

  // Rebirth arcs
  for (const arc of layout.rebirthArcs) {
    ctx.save();
    ctx.strokeStyle = "#e2c58e";
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke(new Path2D(arc.path));
    ctx.restore();
  }

  // Pairing hubs
  for (const hub of layout.hubs) {
    const hubColor = hub.partnerEdge ? EDGE_TYPE_META[hub.partnerEdge.type].stroke : "#33d88e";
    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#090e0c";
    ctx.fill();
    ctx.strokeStyle = hubColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(hub.x, hub.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = hubColor;
    ctx.fill();
  }

  // Preload portraits for visible nodes
  const portraits = workspace.portraits ?? {};
  const loadedPortraits = new Map<string, HTMLImageElement>();
  await Promise.all(
    layout.nodes.map(async (node) => {
      const src = portraits[node.simId];
      if (!src) return;
      const img = await loadImage(src);
      if (img) loadedPortraits.set(node.simId, img);
    }),
  );

  // Sim Cards (Editorial Folio & Mounted Album style)
  for (const node of layout.nodes) {
    const { sim } = node;
    const isArchived = sim.status === "deceased_archived" || sim.status === "purged_from_save";
    const isHeir = sim.lineageBadges.includes("legacy_heir");
    const occStyle = sim.occult ? OCCULT_HEX[sim.occult] : undefined;
    const spineColor = isHeir
      ? "#e2c58e"
      : occStyle
        ? occStyle.border
        : "rgba(204, 168, 104, 0.45)";

    ctx.save();
    if (isArchived) ctx.globalAlpha = 0.82;

    drawRoundedRect(ctx, node.x, node.y, CARD_WIDTH, CARD_HEIGHT, 4);
    const cardGrad = ctx.createLinearGradient(node.x, node.y, node.x, node.y + CARD_HEIGHT);
    cardGrad.addColorStop(0, "#1b2924");
    cardGrad.addColorStop(1, "#101815");
    ctx.fillStyle = cardGrad;
    ctx.fill();

    // 3px left bloodline spine clipped to card corners
    ctx.save();
    drawRoundedRect(ctx, node.x, node.y, CARD_WIDTH, CARD_HEIGHT, 4);
    ctx.clip();
    ctx.fillStyle = spineColor;
    ctx.fillRect(node.x, node.y, 3, CARD_HEIGHT);
    ctx.restore();

    drawRoundedRect(ctx, node.x, node.y, CARD_WIDTH, CARD_HEIGHT, 4);
    ctx.strokeStyle = isHeir
      ? "rgba(204, 168, 104, 0.55)"
      : "rgba(204, 168, 104, 0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // 48x48 .portrait-mount frame
    const ax = node.x + 10;
    const ay = node.y + 9;
    const aSize = 48;

    drawRoundedRect(ctx, ax, ay, aSize, aSize, 3);
    ctx.fillStyle = "#090e0c";
    ctx.fill();
    ctx.strokeStyle = isHeir ? "rgba(226, 197, 142, 0.75)" : "rgba(204, 168, 104, 0.38)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    drawRoundedRect(ctx, ax + 2, ay + 2, aSize - 4, aSize - 4, 2);
    ctx.clip();
    const img = loadedPortraits.get(node.simId);
    if (img) {
      ctx.drawImage(img, ax + 2, ay + 2, aSize - 4, aSize - 4);
    } else {
      ctx.fillStyle = occStyle ? occStyle.bg : "#15201c";
      ctx.fillRect(ax + 2, ay + 2, aSize - 4, aSize - 4);
      const initials =
        `${sim.firstName.slice(0, 1)}${sim.lastName.slice(0, 1)}`.toUpperCase() || "?";
      ctx.fillStyle = isHeir ? "#f2dfb9" : occStyle ? occStyle.text : "#d6cfc0";
      ctx.font = `700 13.5px ${DISPLAY_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(initials, ax + aSize / 2, ay + aSize / 2 + 5);
      ctx.textAlign = "left";
    }
    ctx.restore();

    // Square 2px-rounded status indicator
    drawRoundedRect(ctx, ax + aSize - 7, ay + aSize - 7, 9, 9, 2);
    ctx.fillStyle = STATUS_DOT[sim.status];
    ctx.fill();
    ctx.strokeStyle = "#090e0c";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Name, Life Stage · World, Italic Calling
    const tx = ax + aSize + 10;
    const maxTextW = CARD_WIDTH - (tx - node.x) - 10;

    ctx.fillStyle = "#f7f4ec";
    ctx.font = `600 13.5px ${DISPLAY_FONT}`;
    ctx.fillText(truncateText(ctx, sim.name, maxTextW), tx, node.y + 23);

    ctx.fillStyle = "#878173";
    ctx.font = `500 10.5px ${SANS_FONT}`;
    const ageWorld = `${formatAgeLabel(sim.age)}${sim.worldName ? ` · ${sim.worldName}` : ""}`;
    ctx.fillText(truncateText(ctx, ageWorld, maxTextW), tx, node.y + 39);

    const calling = sim.career?.careerName
      ? `${sim.career.careerName}${sim.career.currentLevel || sim.career.careerLevel ? ` · Lv ${sim.career.currentLevel || sim.career.careerLevel}` : ""}`
      : sim.aspiration?.name
        ? sim.aspiration.name
        : sim.traits.length > 0
          ? sim.traits
              .slice(0, 2)
              .map((t) => t.name)
              .join(" · ")
          : null;
    if (calling) {
      ctx.fillStyle = "rgba(226, 197, 142, 0.9)";
      ctx.font = `italic 500 10.5px ${SANS_FONT}`;
      ctx.fillText(truncateText(ctx, calling, maxTextW), tx, node.y + 54);
    }

    // Bottom typographic metadata rule (matching SimCard.tsx)
    const ruleY = node.y + 84;
    ctx.strokeStyle = "rgba(204, 168, 104, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(node.x + 10, ruleY);
    ctx.lineTo(node.x + CARD_WIDTH - 10, ruleY);
    ctx.stroke();

    const stamps: string[] = [];
    if (sim.occult && OCCULT_STYLE[sim.occult]) {
      stamps.push(OCCULT_STYLE[sim.occult]!.label.toUpperCase());
    }
    if (sim.status === "purged_from_save") {
      stamps.push("ARCHIVED");
    }
    if (sim.branchSource === "mccc_autonomous") {
      stamps.push("MCCC");
    }
    if (sim.rebirthPrevSimId || sim.rebirthNextSimId) {
      stamps.push("↻ REBIRTH");
    }
    if (sim.skills.length > 0 && stamps.length < 2) {
      const topSkill = sim.skills.reduce(
        (best, s) => (s.level > best.level ? s : best),
        sim.skills[0]!,
      );
      stamps.push(`★ ${topSkill.name.toUpperCase()} ${topSkill.level}`);
    }

    const badgeStr =
      sim.lineageBadges.length > 0
        ? sim.lineageBadges
            .slice(0, 3)
            .map((b) => LINEAGE_BADGE_META[b].emoji)
            .join(" ")
        : "";
    const badgeW = badgeStr ? 42 : 0;

    ctx.font = `600 9.5px ${MONO_FONT}`;
    ctx.fillStyle = stamps.length > 0 ? "#d6cfc0" : "#635f54";
    const stampText =
      stamps.length > 0 ? stamps.slice(0, 3).join(" · ") : SIM_STATUS_META[sim.status].label.toUpperCase();
    ctx.fillText(
      truncateText(ctx, stampText, CARD_WIDTH - 24 - badgeW),
      node.x + 10,
      ruleY + 16,
    );

    if (badgeStr) {
      ctx.textAlign = "right";
      ctx.font = `500 10px ${SANS_FONT}`;
      ctx.fillText(badgeStr, node.x + CARD_WIDTH - 10, ruleY + 16);
      ctx.textAlign = "left";
    }

    ctx.restore();
  }

  ctx.restore();

  // Footer legend bar
  const fy = HEADER_H + worldH;
  ctx.fillStyle = "rgba(16, 24, 21, 0.94)";
  ctx.fillRect(0, fy, totalW, FOOTER_H);
  ctx.strokeStyle = "rgba(204, 168, 104, 0.2)";
  ctx.beginPath();
  ctx.moveTo(0, fy);
  ctx.lineTo(totalW, fy);
  ctx.stroke();

  const legendItems = [
    { label: "Spouse", color: "#ec4899" },
    { label: "Affair", color: "#f59e0b" },
    { label: "Bio Parent", color: "#34d399" },
    { label: "Adoptive", color: "#38bdf8" },
    { label: "Rebirth", color: "#e2c58e" },
  ];
  let lx = 28;
  for (const item of legendItems) {
    ctx.fillStyle = item.color;
    ctx.fillRect(lx, fy + 20, 14, 3);
    ctx.fillStyle = "#b2aa9a";
    ctx.font = `500 11px ${SANS_FONT}`;
    ctx.fillText(item.label, lx + 20, fy + 25);
    lx += 20 + ctx.measureText(item.label).width + 22;
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "#cca868";
  ctx.font = `600 11px ${SANS_FONT}`;
  ctx.fillText("plumboblineage.com", totalW - 28, fy + 25);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to render full family tree PNG."));
      },
      "image/png",
    );
  });
}
