// Hardened client-side portrait validation & <canvas> WebP re-encoding.
// Strictly sniffs magic bytes (PNG/JPEG/WebP only — blocks SVG XSS & polyglots)
// and re-encodes through <canvas> to strip EXIF and cap storage size (~25-40 KB).

const MAX_INPUT_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB raw screenshot cap
export const PORTRAIT_OUTPUT_SIZE = 256;

export type AllowedImageMime = "image/png" | "image/jpeg" | "image/webp";

export function sniffImageMime(bytes: Uint8Array): AllowedImageMime | null {
  if (bytes.byteLength < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export async function validatePortraitFile(file: Blob): Promise<AllowedImageMime> {
  if (file.size === 0) {
    throw new Error("Image file is empty.");
  }
  if (file.size > MAX_INPUT_IMAGE_BYTES) {
    throw new Error("Image file exceeds 20 MB limit.");
  }
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const mime = sniffImageMime(header);
  if (!mime) {
    throw new Error("Unsupported image format. Please use PNG, JPEG, or WebP screenshots.");
  }
  return mime;
}

export interface CropParams {
  /** Natural image dimensions */
  naturalWidth: number;
  naturalHeight: number;
  /** Viewport square size in CSS px */
  viewportSize: number;
  /** Scale relative to cover-fit */
  zoom: number;
  /** Pan offset in CSS px from centered position */
  offsetX: number;
  offsetY: number;
}

export function renderCroppedPortraitDataUrl(
  img: HTMLImageElement,
  crop: CropParams,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = PORTRAIT_OUTPUT_SIZE;
  canvas.height = PORTRAIT_OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context unavailable.");
  }

  // Base scale so the image covers the square viewport at zoom=1
  const baseScale = Math.max(
    crop.viewportSize / crop.naturalWidth,
    crop.viewportSize / crop.naturalHeight,
  );
  const effectiveScale = baseScale * crop.zoom;
  const ratio = PORTRAIT_OUTPUT_SIZE / crop.viewportSize;

  const drawW = crop.naturalWidth * effectiveScale * ratio;
  const drawH = crop.naturalHeight * effectiveScale * ratio;
  const drawX = (PORTRAIT_OUTPUT_SIZE - drawW) / 2 + crop.offsetX * ratio;
  const drawY = (PORTRAIT_OUTPUT_SIZE - drawH) / 2 + crop.offsetY * ratio;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#1c1917";
  ctx.fillRect(0, 0, PORTRAIT_OUTPUT_SIZE, PORTRAIT_OUTPUT_SIZE);
  ctx.drawImage(img, drawX, drawY, drawW, drawH);

  // Prefer compact WebP (~25-40 KB), fall back to JPEG if browser lacks WebP encode
  const webp = canvas.toDataURL("image/webp", 0.84);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", 0.86);
}
