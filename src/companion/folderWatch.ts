// Read-only Sims 4 `Saves/` folder watcher using the File System Access API
// (Chrome / Edge / Brave). Gracefully reports unsupported in Firefox / Safari.

export interface WatchedSaveFile {
  name: string;
  slotId: string | null;
  lastModified: number;
  size: number;
}

export interface FolderWatchHandle {
  folderName: string;
  targetFileName: string;
  stop: () => void;
  checkNow: () => Promise<boolean>;
}

// Minimal structural types for File System Access API (not in all TS lib configs)
interface FsFileHandle {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
}

interface FsDirectoryHandle {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<FsFileHandle | { kind: "directory"; name: string }>;
}

interface WindowWithFsAccess extends Window {
  showDirectoryPicker?: (opts?: {
    id?: string;
    mode?: "read" | "readwrite";
  }) => Promise<FsDirectoryHandle>;
}

const SAVE_FILE_RE = /^Slot_([0-9a-fA-F]+)\.save$/;

export function isFolderWatchSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as WindowWithFsAccess).showDirectoryPicker === "function"
  );
}

export function extractSlotIdFromFileName(fileName: string): string | null {
  const match = SAVE_FILE_RE.exec(fileName);
  if (!match?.[1]) return null;
  // Normalize to 8-char lowercase hex matching ExtractedSave.saveSlotId
  return match[1].toLowerCase().padStart(8, "0");
}

export function slotIdsMatch(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b) return false;
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA === normB) return true;
  if (normA.padStart(8, "0") === normB.padStart(8, "0")) return true;
  const hexA = Number.parseInt(normA, 16);
  const hexB = Number.parseInt(normB, 16);
  const decB = /^\d+$/.test(normB) ? Number.parseInt(normB, 10) : Number.NaN;
  const decA = /^\d+$/.test(normA) ? Number.parseInt(normA, 10) : Number.NaN;
  if (Number.isFinite(hexA) && (hexA === hexB || hexA === decB)) return true;
  if (Number.isFinite(hexB) && hexB === decA) return true;
  return false;
}

export async function pickAndWatchSavesFolder(options: {
  preferredSlotId?: string | null;
  preferredFileName?: string | null;
  pollIntervalMs?: number;
  onSaveUpdated: (file: File) => void | Promise<void>;
  onError?: (message: string) => void;
}): Promise<FolderWatchHandle | null> {
  const picker = (window as WindowWithFsAccess).showDirectoryPicker;
  if (!picker) {
    options.onError?.("Folder watch requires Chrome, Edge, or Brave. Use Re-import .save instead.");
    return null;
  }

  let dirHandle: FsDirectoryHandle;
  try {
    dirHandle = await picker({ id: "sims4-saves-watch", mode: "read" });
  } catch (err) {
    // User cancelled picker — not an error
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    options.onError?.(err instanceof Error ? err.message : "Could not open folder.");
    return null;
  }

  // Scan directory for primary Slot_*.save files (ignore .ver0/.ver1 backups)
  const candidates: Array<{ handle: FsFileHandle; file: File; slotId: string | null }> = [];
  for await (const entry of dirHandle.values()) {
    if (entry.kind !== "file") continue;
    if (!SAVE_FILE_RE.test(entry.name)) continue;
    try {
      const file = await entry.getFile();
      candidates.push({
        handle: entry,
        file,
        slotId: extractSlotIdFromFileName(entry.name),
      });
    } catch {
      // Skip unreadable entry
    }
  }

  if (candidates.length === 0) {
    options.onError?.(
      `No Slot_*.save files found in "${dirHandle.name}". Pick your Documents/Electronic Arts/The Sims 4/saves folder.`,
    );
    return null;
  }

  // Prefer exact file name match, then slot ID match, then most recently modified save
  candidates.sort((a, b) => b.file.lastModified - a.file.lastModified);
  const chosen =
    candidates.find(
      (c) => options.preferredFileName && c.handle.name.toLowerCase() === options.preferredFileName.toLowerCase(),
    ) ??
    candidates.find(
      (c) =>
        options.preferredSlotId &&
        (slotIdsMatch(c.slotId, options.preferredSlotId) ||
          c.handle.name.toLowerCase().includes(options.preferredSlotId.toLowerCase())),
    ) ??
    candidates[0]!;

  let lastModified = chosen.file.lastModified;
  let lastSize = chosen.file.size;
  let stopped = false;
  let checking = false;

  const checkNow = async (): Promise<boolean> => {
    if (stopped || checking) return false;
    checking = true;
    try {
      const fresh = await chosen.handle.getFile();
      if (fresh.lastModified !== lastModified || fresh.size !== lastSize) {
        lastModified = fresh.lastModified;
        lastSize = fresh.size;
        await options.onSaveUpdated(fresh);
        return true;
      }
      return false;
    } catch (err) {
      options.onError?.(
        err instanceof Error ? err.message : "Lost read access to watched save file.",
      );
      return false;
    } finally {
      checking = false;
    }
  };

  const timer = window.setInterval(() => {
    void checkNow();
  }, options.pollIntervalMs ?? 5000);

  return {
    folderName: dirHandle.name,
    targetFileName: chosen.handle.name,
    stop: () => {
      stopped = true;
      window.clearInterval(timer);
    },
    checkNow,
  };
}
