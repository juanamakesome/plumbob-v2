// Optional Cloud Sync & Public Share API client.
// Gracefully degrades when running in local-only mode (no Cloudflare Functions/D1).

import type { LineageWorkspace } from "@/model/helpers";
import { parseWorkspaceJson } from "@/storage/export";

export interface CloudUser {
  id: string;
  provider: "discord" | "google";
  displayName: string;
  avatarUrl: string | null;
}

export interface AuthStatus {
  cloudEnabled: boolean;
  providers: { discord: boolean; google: boolean };
  user: CloudUser | null;
}

export interface CloudWorkspaceSummary {
  id: string;
  name: string;
  saveSlotId: string;
  simCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicShareSummary {
  slug: string;
  workspaceId: string;
  title: string;
  simCount: number;
  createdAt: string;
  updatedAt: string;
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("application/json")) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (!res.ok) {
      return { cloudEnabled: false, providers: { discord: false, google: false }, user: null };
    }
    const data = await parseJsonSafe<AuthStatus>(res);
    if (!data) {
      return { cloudEnabled: false, providers: { discord: false, google: false }, user: null };
    }
    return data;
  } catch {
    return { cloudEnabled: false, providers: { discord: false, google: false }, user: null };
  }
}

export async function logoutCloud(): Promise<void> {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
}

export async function listCloudWorkspaces(): Promise<CloudWorkspaceSummary[]> {
  const res = await fetch("/api/workspaces", { credentials: "same-origin" });
  const data = await parseJsonSafe<{ workspaces?: CloudWorkspaceSummary[]; error?: string }>(res);
  if (!res.ok) throw new Error(data?.error || "Could not list cloud trees.");
  return data?.workspaces ?? [];
}

export async function pushWorkspaceToCloud(workspace: LineageWorkspace): Promise<{
  id: string;
  updatedAt: string;
}> {
  const res = await fetch(`/api/workspaces/${encodeURIComponent(workspace.profile.id)}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(workspace),
  });
  const data = await parseJsonSafe<{ id?: string; updatedAt?: string; error?: string }>(res);
  if (!res.ok) throw new Error(data?.error || "Could not sync tree to cloud.");
  return { id: data?.id ?? workspace.profile.id, updatedAt: data?.updatedAt ?? new Date().toISOString() };
}

export async function pullWorkspaceFromCloud(id: string): Promise<LineageWorkspace> {
  const res = await fetch(`/api/workspaces/${encodeURIComponent(id)}`, {
    credentials: "same-origin",
  });
  if (!res.ok) {
    const data = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(data?.error || "Could not load cloud tree.");
  }
  const text = await res.text();
  return parseWorkspaceJson(text);
}

export async function deleteCloudWorkspace(id: string): Promise<void> {
  const res = await fetch(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    const data = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(data?.error || "Could not delete cloud tree.");
  }
}

export async function listMyShares(): Promise<PublicShareSummary[]> {
  const res = await fetch("/api/shares", { credentials: "same-origin" });
  const data = await parseJsonSafe<{ shares?: PublicShareSummary[]; error?: string }>(res);
  if (!res.ok) throw new Error(data?.error || "Could not list share links.");
  return data?.shares ?? [];
}

export async function publishPublicShare(
  workspace: LineageWorkspace,
  options: { includeNotes: boolean; includeEvents: boolean },
): Promise<{ slug: string; title: string; updatedAt: string }> {
  const res = await fetch("/api/shares", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workspace,
      includeNotes: options.includeNotes,
      includeEvents: options.includeEvents,
    }),
  });
  const data = await parseJsonSafe<{
    slug?: string;
    title?: string;
    updatedAt?: string;
    error?: string;
  }>(res);
  if (!res.ok || !data?.slug) {
    throw new Error(data?.error || "Could not create share link.");
  }
  return {
    slug: data.slug,
    title: data.title ?? workspace.profile.name,
    updatedAt: data.updatedAt ?? new Date().toISOString(),
  };
}

export async function revokePublicShare(slug: string): Promise<void> {
  const res = await fetch(`/api/shares/${encodeURIComponent(slug)}`, {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    const data = await parseJsonSafe<{ error?: string }>(res);
    throw new Error(data?.error || "Could not revoke share link.");
  }
}

export async function fetchPublicShare(
  slug: string,
): Promise<{ slug: string; title: string; updatedAt: string; workspace: LineageWorkspace }> {
  const res = await fetch(`/api/shares/${encodeURIComponent(slug)}`, {
    credentials: "omit",
  });
  const data = await parseJsonSafe<{
    slug?: string;
    title?: string;
    updatedAt?: string;
    workspace?: unknown;
    error?: string;
  }>(res);
  if (!res.ok || !data?.workspace) {
    throw new Error(data?.error || "Shared tree not found.");
  }
  const validated = parseWorkspaceJson(JSON.stringify(data.workspace));
  return {
    slug: data.slug ?? slug,
    title: data.title ?? validated.profile.name,
    updatedAt: data.updatedAt ?? validated.profile.updatedAt,
    workspace: validated,
  };
}
