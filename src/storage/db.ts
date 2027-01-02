// Local-first IndexedDB storage for Plumbob Lineage v2 workspaces.
// Requests persistent storage to mitigate browser eviction ("Plumtree trauma").

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { LineageWorkspace } from "@/model/helpers";
import type { SaveProfile } from "@/model/types";

interface PlumbobDbSchema extends DBSchema {
  workspaces: {
    key: string;
    value: LineageWorkspace;
    indexes: { "by-updated": string };
  };
  portraits: {
    key: string;
    value: Record<string, string>;
  };
}

const DB_NAME = "plumbob-lineage-v2";
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<PlumbobDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<PlumbobDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PlumbobDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workspaces")) {
          const store = db.createObjectStore("workspaces", { keyPath: "profile.id" });
          store.createIndex("by-updated", "profile.updatedAt");
        }
        if (!db.objectStoreNames.contains("portraits")) {
          db.createObjectStore("portraits");
        }
      },
    });
  }
  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore in unsupported environments
  }
  return false;
}

export async function saveWorkspaceToDb(
  workspace: LineageWorkspace,
  options: { portraitsDirty?: boolean } = {},
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  const { portraits, ...withoutPortraits } = workspace;
  const wsRecord: LineageWorkspace = { ...withoutPortraits, portraits: {} };
  if (options.portraitsDirty === false) {
    await db.put("workspaces", wsRecord);
    return;
  }
  const tx = db.transaction(["workspaces", "portraits"], "readwrite");
  await Promise.all([
    tx.objectStore("workspaces").put(wsRecord),
    tx.objectStore("portraits").put(portraits ?? {}, workspace.profile.id),
    tx.done,
  ]);
}

export async function loadWorkspaceFromDb(id: string): Promise<LineageWorkspace | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await getDb();
  const [ws, storedPortraits] = await Promise.all([
    db.get("workspaces", id),
    db.get("portraits", id),
  ]);
  if (!ws) return null;
  return {
    ...ws,
    portraits: { ...(ws.portraits ?? {}), ...(storedPortraits ?? {}) },
  };
}

export async function listWorkspaceProfiles(): Promise<SaveProfile[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await getDb();
  const all = await db.getAllFromIndex("workspaces", "by-updated");
  return all
    .map((w) => w.profile)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteWorkspaceFromDb(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  const tx = db.transaction(["workspaces", "portraits"], "readwrite");
  await Promise.all([
    tx.objectStore("workspaces").delete(id),
    tx.objectStore("portraits").delete(id),
    tx.done,
  ]);
}
