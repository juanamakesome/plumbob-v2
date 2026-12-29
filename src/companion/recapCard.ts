// Pure <canvas> 1200x630 Dynasty Recap Card PNG generator.
// CSP-safe, zero external dependencies, ready for Reddit/Discord/Tumblr sharing.

import type { LineageWorkspace } from "@/model/helpers";
import type { ExtractedSim } from "@/model/types";

const CARD_W = 1200;
const CARD_H = 630;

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

function loadImage(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function simInitials(sim: ExtractedSim): string {
  const parts = sim.name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
  }
  return sim.name.slice(0, 2).toUpperCase() || "?";
}

export async function renderDynastyRecapCard(
  workspace: LineageWorkspace,
  generationCount: number,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#0c0a09");
  bg.addColorStop(0.55, "#141210");
  bg.addColorStop(1, "#0b1a14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle decorative glow
  const glow = ctx.createRadialGradient(1040, 90, 20, 1040, 90, 380);
  glow.addColorStop(0, "rgba(16, 185, 129, 0.22)");
  glow.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Outer subtle border
  drawRoundedRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 20);
  ctx.strokeStyle = "rgba(168, 162, 158, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header badge
  ctx.fillStyle = "#34d399";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("◆ PLUMBOB LINEAGE · DYNASTY RECAP", 56, 72);

  // Dynasty title
  ctx.fillStyle = "#fafaf9";
  ctx.font = "700 44px system-ui, -apple-system, sans-serif";
  ctx.fillText(truncateText(ctx, workspace.profile.name, 860), 56, 128);

  // Stats computation
  const allSims = Object.values(workspace.save.sims).filter(
    (s) => !s.species || s.species === "Human",
  );
  const livingCount = allSims.filter((s) => s.status === "active" && !s.death).length;
  const deceasedCount = allSims.filter(
    (s) => s.status === "deceased_archived" || s.status === "ghost_playable" || s.death !== null,
  ).length;
  const occultCount = allSims.filter((s) => Boolean(s.occult)).length;

  const stats = [
    { label: "SIMS", value: String(allSims.length), color: "#fafaf9" },
    { label: "GENERATIONS", value: String(Math.max(1, generationCount)), color: "#34d399" },
    { label: "LIVING", value: String(livingCount), color: "#6ee7b7" },
    { label: "DECEASED", value: String(deceasedCount), color: "#d6d3d1" },
    { label: "OCCULTS", value: String(occultCount), color: "#c4b5fd" },
  ];

  // Draw stat pills
  let sx = 56;
  const sy = 156;
  const sw = 196;
  const sh = 74;
  for (const stat of stats) {
    drawRoundedRect(ctx, sx, sy, sw, sh, 12);
    ctx.fillStyle = "rgba(28, 25, 23, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(120, 113, 108, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = stat.color;
    ctx.font = "700 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.value, sx + 18, sy + 38);

    ctx.fillStyle = "#a8a29e";
    ctx.font = "600 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(stat.label, sx + 18, sy + 58);

    sx += sw + 16;
  }

  // Featured Sims row (up to 6)
  const portraits = workspace.portraits ?? {};
  const featured = [...allSims]
    .sort((a, b) => {
      const score = (s: ExtractedSim) =>
        (portraits[s.simId] ? 100 : 0) +
        (s.lineageBadges.includes("legacy_heir") ? 50 : 0) +
        (s.householdClassification === "active" ? 30 : s.householdClassification === "player" ? 20 : 0) +
        (s.status === "active" ? 10 : 0);
      return score(b) - score(a);
    })
    .slice(0, 6);

  ctx.fillStyle = "#a8a29e";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("FEATURED SIMS", 56, 276);

  const loadedImgs = await Promise.all(
    featured.map((s) => (portraits[s.simId] ? loadImage(portraits[s.simId]!) : Promise.resolve(null))),
  );

  featured.forEach((sim, i) => {
    const cx = 56 + i * 184;
    const cy = 294;
    const cw = 168;
    const ch = 124;

    drawRoundedRect(ctx, cx, cy, cw, ch, 12);
    ctx.fillStyle = "rgba(28, 25, 23, 0.82)";
    ctx.fill();
    ctx.strokeStyle = sim.lineageBadges.includes("legacy_heir")
      ? "rgba(245, 158, 11, 0.45)"
      : "rgba(120, 113, 108, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Circular avatar
    const ax = cx + cw / 2;
    const ay = cy + 44;
    const r = 28;
    const img = loadedImgs[i];
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (img) {
      ctx.drawImage(img, ax - r, ay - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = "#292524";
      ctx.fillRect(ax - r, ay - r, r * 2, r * 2);
      ctx.fillStyle = "#34d399";
      ctx.font = "700 18px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(simInitials(sim), ax, ay + 6);
      ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ax, ay, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Name & subtitle
    ctx.textAlign = "center";
    ctx.fillStyle = "#f5f5f4";
    ctx.font = "600 13px system-ui, -apple-system, sans-serif";
    ctx.fillText(truncateText(ctx, sim.name, cw - 16), cx + cw / 2, cy + 92);

    ctx.fillStyle = "#a8a29e";
    ctx.font = "500 11px system-ui, -apple-system, sans-serif";
    const sub = sim.occult ?? sim.householdName ?? "Sim";
    ctx.fillText(truncateText(ctx, sub, cw - 16), cx + cw / 2, cy + 110);
    ctx.textAlign = "left";
  });

  // Recent Chronicle Highlights
  ctx.fillStyle = "#a8a29e";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("CHRONICLE HIGHLIGHTS", 56, 456);

  const recentEvents = [...workspace.events].slice(0, 3);
  if (recentEvents.length === 0) {
    ctx.fillStyle = "#78716c";
    ctx.font = "400 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Re-import your .save file after playing to auto-log births, marriages, deaths, and milestones.",
      56,
      488,
    );
  } else {
    recentEvents.forEach((ev, idx) => {
      const ey = 486 + idx * 32;
      ctx.fillStyle = "#34d399";
      ctx.font = "700 14px system-ui, -apple-system, sans-serif";
      ctx.fillText("•", 56, ey);

      ctx.fillStyle = "#e7e5e4";
      ctx.font = "500 15px system-ui, -apple-system, sans-serif";
      ctx.fillText(truncateText(ctx, ev.title, 1060), 74, ey);
    });
  }

  // Footer
  ctx.fillStyle = "#78716c";
  ctx.font = "500 12px system-ui, -apple-system, sans-serif";
  ctx.fillText("plumboblineage.com · Free, Local-First Sims 4 Family Tree", 56, CARD_H - 38);

  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  ctx.textAlign = "right";
  ctx.fillText(dateLabel, CARD_W - 56, CARD_H - 38);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to render PNG recap card."));
      },
      "image/png",
    );
  });
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
