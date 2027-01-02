// Instant drag-and-zoom Face Cropper modal for Sims 4 screenshots.
// Supports file picker, drag-and-drop, and Ctrl+V clipboard paste.

import { Camera, ClipboardPaste, RotateCcw, Trash2, Upload, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { renderCroppedPortraitDataUrl, validatePortraitFile } from "@/storage/portraits";
import { BrassPhotoCorners } from "@/ui/SiteShell";

interface PortraitCropperModalProps {
  simName: string;
  existingPortraitUrl: string | null;
  initialFile?: Blob | null;
  onSave: (dataUrl: string) => void;
  onRemove: () => void;
  onClose: () => void;
}

const VIEWPORT_SIZE = 288;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

export function PortraitCropperModal({
  simName,
  existingPortraitUrl,
  initialFile,
  onSave,
  onRemove,
  onClose,
}: PortraitCropperModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1.2);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  const loadBlob = useCallback(async (blob: Blob) => {
    setError(null);
    try {
      await validatePortraitFile(blob);
      const url = URL.createObjectURL(blob);
      setObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setZoom(1.25);
      setOffset({ x: 0, y: 0 });
      setNaturalSize(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    if (initialFile) {
      void loadBlob(initialFile);
    }
  }, [initialFile, loadBlob]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  // Listen for Ctrl+V clipboard paste while modal is open
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void loadBlob(blob);
            return;
          }
        }
      }
    };
    const dialog = dialogRef.current;
    const focusableSel =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    dialog?.querySelector<HTMLElement>(focusableSel)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "Tab" && dialog) {
        const nodes = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSel));
        if (nodes.length === 0) return;
        const first = nodes[0]!;
        const last = nodes[nodes.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [loadBlob, onClose]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((z * factor).toFixed(3)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !objectUrl) return;
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan) return;
    setOffset({
      x: pan.origX + (e.clientX - pan.startX),
      y: pan.origY + (e.clientY - pan.startY),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panRef.current) return;
    panRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleSave = () => {
    if (!imgRef.current || !naturalSize) return;
    try {
      const dataUrl = renderCroppedPortraitDataUrl(imgRef.current, {
        naturalWidth: naturalSize.w,
        naturalHeight: naturalSize.h,
        viewportSize: VIEWPORT_SIZE,
        zoom,
        offsetX: offset.x,
        offsetY: offset.y,
      });
      onSave(dataUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const baseScale = naturalSize
    ? Math.max(VIEWPORT_SIZE / naturalSize.w, VIEWPORT_SIZE / naturalSize.h)
    : 1;
  const imgDisplayW = naturalSize ? naturalSize.w * baseScale * zoom : VIEWPORT_SIZE;
  const imgDisplayH = naturalSize ? naturalSize.h * baseScale * zoom : VIEWPORT_SIZE;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="portrait-cropper-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in heirloom-surface relative w-full max-w-md rounded-[4px] border border-brass-400/32 p-5 shadow-2xl"
      >
        <BrassPhotoCorners />
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-plumbob-400" />
            <h3
              id="portrait-cropper-title"
              className="font-display text-base font-semibold text-parchment-50"
            >
              Portrait for {simName}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close portrait cropper"
            onClick={onClose}
            className="rounded-[3px] p-1 text-parchment-400 hover:bg-velvet-800 hover:text-parchment-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1 text-xs text-parchment-400">
          Drop a Sims 4 screenshot, choose a file, or press{" "}
          <kbd className="rounded-[2px] border border-brass-400/30 bg-velvet-850 px-1 py-0.5 font-mono text-[10px] text-parchment-200">
            Ctrl+V
          </kbd>{" "}
          to paste. Drag to pan, scroll wheel to zoom on their face.
        </p>

        {/* Crop Viewport or Dropzone */}
        <div className="mt-4 flex flex-col items-center">
          {objectUrl ? (
            <>
              <div
                onWheel={handleWheel}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
                className="relative cursor-grab overflow-hidden rounded-[3px] border border-brass-400/35 bg-velvet-950 active:cursor-grabbing"
              >
                <img
                  ref={imgRef}
                  src={objectUrl}
                  alt="Portrait crop source"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  style={{
                    width: imgDisplayW,
                    height: imgDisplayH,
                    left: (VIEWPORT_SIZE - imgDisplayW) / 2 + offset.x,
                    top: (VIEWPORT_SIZE - imgDisplayH) / 2 + offset.y,
                  }}
                  className="pointer-events-none absolute max-w-none select-none"
                />
                {/* Subtle circular face framing guide */}
                <div className="pointer-events-none absolute inset-3 rounded-full border border-dashed border-brass-300/60" />
              </div>

              {/* Zoom controls */}
              <div className="mt-3 flex w-full max-w-[288px] items-center gap-2">
                <ZoomOut className="h-3.5 w-3.5 text-parchment-400" />
                <input
                  type="range"
                  min={MIN_ZOOM}
                  max={MAX_ZOOM}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 accent-plumbob-400"
                />
                <ZoomIn className="h-3.5 w-3.5 text-parchment-400" />
                <button
                  type="button"
                  title="Reset pan & zoom"
                  onClick={() => {
                    setZoom(1.25);
                    setOffset({ x: 0, y: 0 });
                  }}
                  className="rounded-[3px] p-1 text-parchment-400 hover:bg-velvet-800 hover:text-parchment-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) void loadBlob(file);
              }}
              style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
              className={`flex flex-col items-center justify-center rounded-[3px] border border-dashed p-6 text-center transition ${
                dragOver
                  ? "border-plumbob-400 bg-plumbob-500/10"
                  : "border-brass-400/32 bg-velvet-950/75"
              }`}
            >
              {existingPortraitUrl ? (
                <img
                  src={existingPortraitUrl}
                  alt={simName}
                  className="portrait-mount mb-3 h-24 w-24 object-cover"
                />
              ) : (
                <ClipboardPaste className="mb-3 h-8 w-8 text-parchment-500" />
              )}
              <p className="text-xs font-medium text-parchment-200">
                Drop screenshot or press Ctrl+V
              </p>
              <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] border border-brass-400/30 bg-velvet-850 px-3 py-1.5 text-xs font-medium text-parchment-100 transition hover:border-plumbob-400/50 hover:bg-velvet-800">
                <Upload className="h-3.5 w-3.5" />
                Choose PNG / JPG / WebP
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void loadBlob(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-[3px] border border-rose-500/35 bg-rose-950/40 px-3 py-1.5 text-xs text-rose-300">
            {error}
          </p>
        )}

        {/* Footer actions */}
        <div className="mt-5 flex items-center justify-between gap-2 border-t border-brass-400/16 pt-4">
          <div>
            {existingPortraitUrl && (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 text-xs font-medium text-rose-400 hover:bg-rose-950/50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {objectUrl && (
              <label className="cursor-pointer rounded-[3px] border border-brass-400/30 px-3 py-1.5 text-xs font-medium text-parchment-200 hover:border-brass-300/60 hover:text-parchment-50">
                Different Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void loadBlob(file);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-[3px] px-3 py-1.5 text-xs font-medium text-parchment-400 hover:text-parchment-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!objectUrl || !naturalSize}
              onClick={handleSave}
              className="rounded-[3px] bg-plumbob-400 px-3.5 py-1.5 text-xs font-semibold text-velvet-950 transition hover:bg-plumbob-300 disabled:opacity-40"
            >
              Save Portrait
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
