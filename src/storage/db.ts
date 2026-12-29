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
}

const DB_NAME = "plumbob-lineage-v2";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PlumbobDbSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<PlumbobDbSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PlumbobDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workspaces")) {
          const store = db.createObjectStore("workspaces", { keyPath: "profile.id" });
          store.createIndex("by-updated", "profile.updatedAt");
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

export async function saveWorkspaceToDb(workspace: LineageWorkspace): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await getDb();
  await db.put("workspaces", workspace);
}

export async function loadWorkspaceFromDb(id: string): Promise<LineageWorkspace | null> {
  if (typeof indexedDB === "undefined") return null;
  const db = await getDb();
  return (await db.get("workspaces", id)) ?? null;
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
  await db.delete("workspaces", id);
}
