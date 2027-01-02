// Pure <canvas> 1200x630 Dynasty Recap Card PNG generator.
// Editorial Genealogy Folio & Mounted Photo Album palette, CSP-safe, zero external dependencies.

import type { LineageWorkspace } from "@/model/helpers";
import type { ExtractedSim } from "@/model/types";

const CARD_W = 1200;
const CARD_H = 630;
const DISPLAY_FONT = '"Fraunces Variable", Georgia, serif';
const SANS_FONT = '"Plus Jakarta Sans Variable", system-ui, -apple-system, sans-serif';
const MONO_FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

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

function drawBrassCorners(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, arm = 14) {
  ctx.save();
  ctx.strokeStyle = "rgba(204, 168, 104, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + arm);
  ctx.lineTo(x, y);
  ctx.lineTo(x + arm, y);
  // Top-right
  ctx.moveTo(x + w - arm, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + arm);
  // Bottom-left
  ctx.moveTo(x, y + h - arm);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + arm, y + h);
  // Bottom-right
  ctx.moveTo(x + w - arm, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - arm);
  ctx.stroke();
  ctx.restore();
}

function drawPlumbobEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const halfW = size * 0.42;
  const halfH = size * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.closePath();
  ctx.fillStyle = "#67ebb0";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.closePath();
  ctx.fillStyle = "#18b873";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx, cy - halfH);
  ctx.lineTo(cx + halfW, cy);
  ctx.lineTo(cx, cy + halfH);
  ctx.lineTo(cx - halfW, cy);
  ctx.closePath();
  ctx.strokeStyle = "rgba(242, 223, 185, 0.75)";
  ctx.lineWidth = 1.1;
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

  // Deep Heirloom Velvet background
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#090e0c");
  bg.addColorStop(0.55, "#101815");
  bg.addColorStop(1, "#0b1511");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Subtle archival dot-grid texture
  ctx.fillStyle = "rgba(204, 168, 104, 0.11)";
  for (let gx = 28; gx < CARD_W - 24; gx += 26) {
    for (let gy = 28; gy < CARD_H - 24; gy += 26) {
      ctx.fillRect(gx, gy, 1.1, 1.1);
    }
  }

  // Soft ambient wash
  const glow = ctx.createRadialGradient(1040, 88, 16, 1040, 88, 420);
  glow.addColorStop(0, "rgba(51, 216, 142, 0.11)");
  glow.addColorStop(0.55, "rgba(204, 168, 104, 0.05)");
  glow.addColorStop(1, "rgba(9, 14, 12, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Crisp 4px archival folio frame + engraved inner brass corners
  drawRoundedRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 4);
  ctx.strokeStyle = "rgba(204, 168, 104, 0.3)";
  ctx.lineWidth = 1.25;
  ctx.stroke();
  drawBrassCorners(ctx, 28, 28, CARD_W - 56, CARD_H - 56, 14);

  // Masthead rubric + Fraunces dynasty title
  drawPlumbobEmblem(ctx, 64, 62, 16);
  ctx.fillStyle = "#cca868";
  ctx.font = `600 11.5px ${MONO_FONT}`;
  ctx.fillText("PLUMBOB LINEAGE · EDITION II · DYNASTY RECAP", 84, 66);

  ctx.fillStyle = "#f7f4ec";
  ctx.font = `700 42px ${DISPLAY_FONT}`;
  ctx.fillText(truncateText(ctx, workspace.profile.name, CARD_W - 112), 56, 118);

  // Open 5-column Ruled Archival Stats Ledger (zero boxed stat cards)
  const allSims = Object.values(workspace.save.sims).filter(
    (s) => !s.species || s.species === "Human",
  );
  const livingCount = allSims.filter((s) => s.status === "active" && !s.death).length;
  const deceasedCount = allSims.filter(
    (s) => s.status === "deceased_archived" || s.status === "ghost_playable" || s.death !== null,
  ).length;
  const occultCount = allSims.filter((s) => Boolean(s.occult)).length;

  const stats = [
    { label: "SIMS", value: String(allSims.length), color: "#f7f4ec" },
    { label: "GENERATIONS", value: String(Math.max(1, generationCount)), color: "#33d88e" },
    { label: "LIVING", value: String(livingCount), color: "#a7f6cf" },
    { label: "DECEASED", value: String(deceasedCount), color: "#d6cfc0" },
    { label: "OCCULTS", value: String(occultCount), color: "#e2c58e" },
  ];

  const ledgerX = 56;
  const ledgerW = CARD_W - 112;
  const ledgerTop = 144;
  const ledgerBottom = 216;
  const colW = ledgerW / stats.length;

  ctx.strokeStyle = "rgba(204, 168, 104, 0.24)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ledgerX, ledgerTop);
  ctx.lineTo(ledgerX + ledgerW, ledgerTop);
  ctx.moveTo(ledgerX, ledgerBottom);
  ctx.lineTo(ledgerX + ledgerW, ledgerBottom);
  ctx.stroke();

  stats.forEach((stat, idx) => {
    const cx = ledgerX + idx * colW;
    if (idx > 0) {
      ctx.strokeStyle = "rgba(204, 168, 104, 0.16)";
      ctx.beginPath();
      ctx.moveTo(cx, ledgerTop + 10);
      ctx.lineTo(cx, ledgerBottom - 10);
      ctx.stroke();
    }
    const padL = idx === 0 ? 4 : 20;
    ctx.fillStyle = "#878173";
    ctx.font = `600 10.5px ${MONO_FONT}`;
    ctx.fillText(stat.label, cx + padL, ledgerTop + 23);

    ctx.fillStyle = stat.color;
    ctx.font = `700 28px ${DISPLAY_FONT}`;
    ctx.fillText(stat.value, cx + padL, ledgerTop + 57);
  });

  // Featured Lineage row (up to 6 mounted album plates with square portrait mounts)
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
  ctx.font = `600 11px ${MONO_FONT}`;
  ctx.fillText("FEATURED LINEAGE", 56, 250);

  const loadedImgs = await Promise.all(
    featured.map((s) => (portraits[s.simId] ? loadImage(portraits[s.simId]!) : Promise.resolve(null))),
  );

  const cardGap = 13.6;
  const cw = 170;
  const ch = 134;
  featured.forEach((sim, i) => {
    const cx = 56 + i * (cw + cardGap);
    const cy = 266;
    const isHeir = sim.lineageBadges.includes("legacy_heir");

    drawRoundedRect(ctx, cx, cy, cw, ch, 4);
    ctx.fillStyle = "rgba(21, 32, 28, 0.92)";
    ctx.fill();

    // 3px left bloodline spine
    ctx.save();
    drawRoundedRect(ctx, cx, cy, cw, ch, 4);
    ctx.clip();
    ctx.fillStyle = isHeir ? "#e2c58e" : "rgba(204, 168, 104, 0.45)";
    ctx.fillRect(cx, cy, 3, ch);
    ctx.restore();

    drawRoundedRect(ctx, cx, cy, cw, ch, 4);
    ctx.strokeStyle = isHeir ? "rgba(226, 197, 142, 0.55)" : "rgba(204, 168, 104, 0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Square 52x52 .portrait-mount frame
    const pSize = 52;
    const px = cx + (cw - pSize) / 2;
    const py = cy + 16;

    drawRoundedRect(ctx, px, py, pSize, pSize, 3);
    ctx.fillStyle = "#090e0c";
    ctx.fill();
    ctx.strokeStyle = isHeir ? "rgba(226, 197, 142, 0.75)" : "rgba(204, 168, 104, 0.4)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const img = loadedImgs[i];
    ctx.save();
    drawRoundedRect(ctx, px + 2, py + 2, pSize - 4, pSize - 4, 2);
    ctx.clip();
    if (img) {
      ctx.drawImage(img, px + 2, py + 2, pSize - 4, pSize - 4);
    } else {
      ctx.fillStyle = "#15201c";
      ctx.fillRect(px + 2, py + 2, pSize - 4, pSize - 4);
      ctx.fillStyle = isHeir ? "#f2dfb9" : "#33d88e";
      ctx.font = `700 17px ${DISPLAY_FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(simInitials(sim), px + pSize / 2, py + pSize / 2 + 6);
      ctx.textAlign = "left";
    }
    ctx.restore();

    // Name & italic calling/subtitle
    ctx.textAlign = "center";
    ctx.fillStyle = "#f7f4ec";
    ctx.font = `600 13px ${DISPLAY_FONT}`;
    ctx.fillText(truncateText(ctx, sim.name, cw - 20), cx + cw / 2, cy + 92);

    ctx.fillStyle = "#b2aa9a";
    ctx.font = `italic 500 11px ${SANS_FONT}`;
    const sub = sim.career?.careerName ?? sim.aspiration?.name ?? sim.occult ?? sim.householdName ?? "Sim";
    ctx.fillText(truncateText(ctx, sub, cw - 20), cx + cw / 2, cy + 112);
    ctx.textAlign = "left";
  });

  // Chronicle Highlights with continuous vertical chronological spine & diamond markers
  ctx.fillStyle = "#cca868";
  ctx.font = `600 11px ${MONO_FONT}`;
  ctx.fillText("CHRONICLE HIGHLIGHTS", 56, 438);

  const recentEvents = [...workspace.events].slice(0, 3);
  if (recentEvents.length === 0) {
    ctx.fillStyle = "#878173";
    ctx.font = `italic 400 13.5px ${SANS_FONT}`;
    ctx.fillText(
      "Re-import your .save file after playing to auto-log births, marriages, deaths, and milestones.",
      56,
      472,
    );
  } else {
    const spineX = 63;
    const firstY = 468;
    const rowStep = 31;
    const lastY = firstY + (recentEvents.length - 1) * rowStep;

    if (recentEvents.length > 1) {
      ctx.strokeStyle = "rgba(204, 168, 104, 0.34)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(spineX, firstY - 4);
      ctx.lineTo(spineX, lastY - 4);
      ctx.stroke();
    }

    recentEvents.forEach((ev, idx) => {
      const ey = firstY + idx * rowStep;

      // Rotated brass diamond marker
      ctx.save();
      ctx.translate(spineX, ey - 4);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#090e0c";
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.strokeStyle = "#cca868";
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-3.5, -3.5, 7, 7);
      ctx.restore();

      const kindLabel = ev.kind.toUpperCase();
      ctx.fillStyle = "#33d88e";
      ctx.font = `600 10.5px ${MONO_FONT}`;
      ctx.fillText(kindLabel, 82, ey);

      ctx.fillStyle = "#ece7dc";
      ctx.font = `500 14px ${SANS_FONT}`;
      ctx.fillText(truncateText(ctx, ev.title, 960), 174, ey);
    });
  }

  // Editorial double-ruled colophon footer
  const footerRuleY = CARD_H - 64;
  ctx.strokeStyle = "rgba(204, 168, 104, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, footerRuleY);
  ctx.lineTo(CARD_W - 56, footerRuleY);
  ctx.moveTo(56, footerRuleY + 3);
  ctx.lineTo(CARD_W - 56, footerRuleY + 3);
  ctx.stroke();

  ctx.fillStyle = "#cca868";
  ctx.font = `600 12px ${MONO_FONT}`;
  const brandText = "plumboblineage.com";
  ctx.fillText(brandText, 56, CARD_H - 36);
  const brandW = ctx.measureText(brandText).width;
  ctx.fillStyle = "#878173";
  ctx.font = `500 12px ${SANS_FONT}`;
  ctx.fillText("  ·  Free, Local-First Sims 4 Genealogy Folio", 56 + brandW, CARD_H - 36);

  const dateLabel = new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  ctx.textAlign = "right";
  ctx.fillStyle = "#878173";
  ctx.font = `500 11.5px ${MONO_FONT}`;
  ctx.fillText(dateLabel, CARD_W - 56, CARD_H - 36);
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
