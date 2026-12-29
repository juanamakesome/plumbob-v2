// Pure <canvas> 1200x630 Dynasty Recap Card PNG generator.
// Heirloom Velvet & Brass palette, CSP-safe, zero external dependencies.

import type { LineageWorkspace } from "@/model/helpers";
import type { ExtractedSim } from "@/model/types";

const CARD_W = 1200;
const CARD_H = 630;
const DISPLAY_FONT = '"Fraunces Variable", Georgia, serif';
const SANS_FONT = '"Plus Jakarta Sans Variable", system-ui, -apple-system, sans-serif';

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

function drawPlumbobEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const halfW = size * 0.42;
  const halfH = size * 0.72;
  ctx.save();
  // Left bright facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.closePath();
  ctx.fillStyle = "#5eeea8";
  ctx.fill();

  // Right deep facet
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.closePath();
  ctx.fillStyle = "#1aa566";
  ctx.fill();

  // Brass outline
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
  ctx.strokeStyle = "rgba(204, 168, 104, 0.75)";
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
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
  while (out.length > 1 && ctx.measureText(`${out}...`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}...`;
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

  // Heirloom Velvet background gradient
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#090e0c");
  bg.addColorStop(0.55, "#111a16");
  bg.addColorStop(1, "#0b1712");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Soft emerald & brass corner ambience
  const glow = ctx.createRadialGradient(1040, 88, 16, 1040, 88, 400);
  glow.addColorStop(0, "rgba(51, 216, 142, 0.16)");
  glow.addColorStop(0.55, "rgba(204, 168, 104, 0.06)");
  glow.addColorStop(1, "rgba(9, 14, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Outer brushed brass border
  drawRoundedRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 20);
  ctx.strokeStyle = "rgba(204, 168, 104, 0.32)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header emblem + label
  drawPlumbobEmblem(ctx, 64, 66, 18);
  ctx.fillStyle = "#cca868";
  ctx.font = `600 13px ${SANS_FONT}`;
  ctx.fillText("PLUMBOB LINEAGE · DYNASTY RECAP", 84, 71);

  // Dynasty title
  ctx.fillStyle = "#f4efe6";
  ctx.font = `700 44px ${DISPLAY_FONT}`;
  ctx.fillText(truncateText(ctx, workspace.profile.name, 960), 56, 128);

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
    { label: "SIMS", value: String(allSims.length), color: "#f4efe6" },
    { label: "GENERATIONS", value: String(Math.max(1, generationCount)), color: "#33d88e" },
    { label: "LIVING", value: String(livingCount), color: "#80efc0" },
    { label: "DECEASED", value: String(deceasedCount), color: "#d6cfc2" },
    { label: "OCCULTS", value: String(occultCount), color: "#cca868" },
  ];

  // Draw stat tiles
  let sx = 56;
  const sy = 156;
  const sw = 196;
  const sh = 74;
  for (const stat of stats) {
    drawRoundedRect(ctx, sx, sy, sw, sh, 12);
    ctx.fillStyle = "rgba(21, 31, 27, 0.9)";
    ctx.fill();
    ctx.strokeStyle = "rgba(204, 168, 104, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = stat.color;
    ctx.font = `700 28px ${SANS_FONT}`;
    ctx.fillText(stat.value, sx + 18, sy + 38);

    ctx.fillStyle = "#98a39c";
    ctx.font = `600 11px ${SANS_FONT}`;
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
        (s.householdClassification === "active"
          ? 30
          : s.householdClassification === "player"
            ? 20
            : 0) +
        (s.status === "active" ? 10 : 0);
      return score(b) - score(a);
    })
    .slice(0, 6);

  ctx.fillStyle = "#cca868";
  ctx.font = `600 12px ${SANS_FONT}`;
  ctx.fillText("FEATURED SIMS", 56, 274);

  const loadedImgs = await Promise.all(
    featured.map((s) => (portraits[s.simId] ? loadImage(portraits[s.simId]!) : Promise.resolve(null))),
  );

  featured.forEach((sim, i) => {
    const cx = 56 + i * 184;
    const cy = 292;
    const cw = 168;
    const ch = 126;

    drawRoundedRect(ctx, cx, cy, cw, ch, 12);
    ctx.fillStyle = "rgba(21, 31, 27, 0.88)";
    ctx.fill();
    ctx.strokeStyle = sim.lineageBadges.includes("legacy_heir")
      ? "rgba(204, 168, 104, 0.65)"
      : "rgba(204, 168, 104, 0.2)";
    ctx.lineWidth = sim.lineageBadges.includes("legacy_heir") ? 1.5 : 1;
    ctx.stroke();

    // Circular portrait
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
      ctx.fillStyle = "#192621";
      ctx.fillRect(ax - r, ay - r, r * 2, r * 2);
      ctx.fillStyle = "#33d88e";
      ctx.font = `700 18px ${DISPLAY_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(simInitials(sim), ax, ay + 6);
      ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(ax, ay, r, 0, Math.PI * 2);
    ctx.strokeStyle = sim.lineageBadges.includes("legacy_heir")
      ? "rgba(204, 168, 104, 0.75)"
      : "rgba(51, 216, 142, 0.4)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Name & subtitle
    ctx.textAlign = "center";
    ctx.fillStyle = "#f4efe6";
    ctx.font = `600 13px ${SANS_FONT}`;
    ctx.fillText(truncateText(ctx, sim.name, cw - 16), cx + cw / 2, cy + 94);

    ctx.fillStyle = "#98a39c";
    ctx.font = `500 11px ${SANS_FONT}`;
    const sub = sim.occult ?? sim.householdName ?? "Sim";
    ctx.fillText(truncateText(ctx, sub, cw - 16), cx + cw / 2, cy + 112);
    ctx.textAlign = "left";
  });

  // Recent Chronicle Highlights
  ctx.fillStyle = "#cca868";
  ctx.font = `600 12px ${SANS_FONT}`;
  ctx.fillText("CHRONICLE HIGHLIGHTS", 56, 456);

  const recentEvents = [...workspace.events].slice(0, 3);
  if (recentEvents.length === 0) {
    ctx.fillStyle = "#7c8982";
    ctx.font = `400 14px ${SANS_FONT}`;
    ctx.fillText(
      "Re-import your .save file after playing to auto-log births, marriages, deaths, and milestones.",
      56,
      488,
    );
  } else {
    recentEvents.forEach((ev, idx) => {
      const ey = 486 + idx * 32;
      ctx.fillStyle = "#33d88e";
      ctx.font = `700 14px ${SANS_FONT}`;
      ctx.fillText("•", 56, ey);

      ctx.fillStyle = "#e6dfd2";
      ctx.font = `500 15px ${SANS_FONT}`;
      ctx.fillText(truncateText(ctx, ev.title, 1060), 74, ey);
    });
  }

  // Footer
  ctx.fillStyle = "#cca868";
  ctx.font = `600 13px ${SANS_FONT}`;
  const brandText = "plumboblineage.com";
  ctx.fillText(brandText, 56, CARD_H - 38);
  const brandW = ctx.measureText(brandText).width;
  ctx.fillStyle = "#98a69e";
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillText(" · Free, Local-First Sims 4 Family Tree", 56 + brandW, CARD_H - 38);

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
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
