// Optional Cloud Sync & Spoiler-Free Public Share modal.
// Works gracefully in local-only mode without requiring login.

import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  Link2,
  LogOut,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  deleteCloudWorkspace,
  fetchAuthStatus,
  listCloudWorkspaces,
  listMyShares,
  logoutCloud,
  publishPublicShare,
  pullWorkspaceFromCloud,
  pushWorkspaceToCloud,
  revokePublicShare,
  type AuthStatus,
  type CloudWorkspaceSummary,
  type PublicShareSummary,
} from "@/cloud/client";
import type { LineageWorkspace } from "@/model/helpers";
import { sanitizeWorkspaceForPublicShare } from "@/shared/shareSanitizer";
import { serializeWorkspaceJson, triggerFileDownload } from "@/storage/export";
import { BrassPhotoCorners } from "@/ui/SiteShell";

interface CloudShareModalProps {
  workspace: LineageWorkspace;
  onClose: () => void;
  onImportCloudWorkspace: (ws: LineageWorkspace) => Promise<void>;
  onToast: (msg: string) => void;
}

export function CloudShareModal({
  workspace,
  onClose,
  onImportCloudWorkspace,
  onToast,
}: CloudShareModalProps) {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cloudTrees, setCloudTrees] = useState<CloudWorkspaceSummary[]>([]);
  const [shares, setShares] = useState<PublicShareSummary[]>([]);
  const [includeNotes, setIncludeNotes] = useState(false);
  const [includeEvents, setIncludeEvents] = useState(true);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const hiddenEdgeCount = workspace.edges.filter(
    (e) => e.visibility === "hidden_spoiler" || e.visibility === "secret_in_lore",
  ).length;

  const loadStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const status = await fetchAuthStatus();
      setAuth(status);
      if (status.cloudEnabled && status.user) {
        const [trees, myShares] = await Promise.all([
          listCloudWorkspaces(),
          listMyShares(),
        ]);
        setCloudTrees(trees);
        setShares(myShares);
      } else {
        setCloudTrees([]);
        setShares([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load cloud status.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    const focusableSel =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const firstFocusable = dialog?.querySelector<HTMLElement>(focusableSel);
    firstFocusable?.focus();

    const onKey = (e: KeyboardEvent) => {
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleDownloadSpoilerFreeJson = () => {
    const sanitized = sanitizeWorkspaceForPublicShare(workspace, {
      includeNotes,
      includeEvents,
    });
    const slug = workspace.profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "plumbob";
    triggerFileDownload(
      serializeWorkspaceJson(sanitized),
      `${slug}-public.plumbob.json`,
      "application/json",
    );
    onToast("Downloaded spoiler-free JSON copy.");
  };

  const handleSyncUp = async () => {
    setBusy("sync-up");
    setError(null);
    try {
      await pushWorkspaceToCloud(workspace);
      const trees = await listCloudWorkspaces();
      setCloudTrees(trees);
      onToast(`Synced "${workspace.profile.name}" to cloud.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed.");
    } finally {
      setBusy(null);
    }
  };

  const handlePull = async (id: string) => {
    setBusy(`pull:${id}`);
    setError(null);
    try {
      const ws = await pullWorkspaceFromCloud(id);
      await onImportCloudWorkspace(ws);
      onToast(`Loaded "${ws.profile.name}" from cloud.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load cloud tree.");
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteCloud = async (id: string) => {
    setBusy(`del:${id}`);
    setError(null);
    try {
      await deleteCloudWorkspace(id);
      setCloudTrees((prev) => prev.filter((t) => t.id !== id));
      onToast("Deleted cloud backup.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  };

  const handlePublishShare = async () => {
    setBusy("share");
    setError(null);
    try {
      const res = await publishPublicShare(workspace, { includeNotes, includeEvents });
      const myShares = await listMyShares();
      setShares(myShares);
      const url = `${window.location.origin}/?share=${encodeURIComponent(res.slug)}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopiedSlug(res.slug);
        window.setTimeout(() => setCopiedSlug(null), 2500);
        onToast("Share link copied to clipboard.");
      } catch {
        onToast("Spoiler-free share link updated.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish share link.");
    } finally {
      setBusy(null);
    }
  };

  const handleRevokeShare = async (slug: string) => {
    setBusy(`revoke:${slug}`);
    setError(null);
    try {
      await revokePublicShare(slug);
      setShares((prev) => prev.filter((s) => s.slug !== slug));
      onToast("Revoked share link.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke share link.");
    } finally {
      setBusy(null);
    }
  };

  const handleCopyLink = async (slug: string) => {
    const url = `${window.location.origin}/?share=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 2000);
    } catch {
      onToast(url);
    }
  };

  const handleLogout = async () => {
    setBusy("logout");
    try {
      await logoutCloud();
      await loadStatus();
      onToast("Signed out.");
    } finally {
      setBusy(null);
    }
  };

  const activeShareForCurrent = shares.find((s) => s.workspaceId === workspace.profile.id);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloud-share-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in heirloom-surface relative flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-[4px] border border-brass-400/32 shadow-2xl"
      >
        <BrassPhotoCorners />
        {/* Header */}
        <div className="flex items-center justify-between border-b border-brass-400/18 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-plumbob-400" />
            <h2
              id="cloud-share-modal-title"
              className="font-display text-base font-semibold text-parchment-50"
            >
              Share &amp; Cloud Sync
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close share modal"
            onClick={onClose}
            className="rounded-[3px] p-1 text-parchment-400 transition hover:bg-velvet-800 hover:text-parchment-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-brass-400/18 overflow-y-auto px-5 py-4 text-xs">
          {error && (
            <div className="mb-4 rounded-[3px] border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-rose-200">
              {error}
            </div>
          )}

          {/* Spoiler-free export options (always available, local or cloud) */}
          <section className="space-y-2.5 pb-5">
            <div className="flex items-center gap-2 text-parchment-100">
              <Shield className="h-3.5 w-3.5 text-plumbob-400" />
              <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                Spoiler-Free Sharing
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-parchment-400">
              All <span className="text-parchment-200">Hidden Spoiler</span> and{" "}
              <span className="text-parchment-200">Secret in Lore</span> relationships (
              {hiddenEdgeCount} in this tree) plus raw save relationship flags are stripped
              before sharing.
            </p>
            <div className="flex flex-wrap gap-4 pt-1 text-[11px] text-parchment-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeEvents}
                  onChange={(e) => setIncludeEvents(e.target.checked)}
                  className="accent-plumbob-400"
                />
                Include Chronicle events
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={includeNotes}
                  onChange={(e) => setIncludeNotes(e.target.checked)}
                  className="accent-plumbob-400"
                />
                Include Sim notes
              </label>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleDownloadSpoilerFreeJson}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-brass-400/28 bg-velvet-850 px-3 py-1.5 font-medium text-parchment-100 transition hover:border-brass-300/60"
              >
                <Download className="h-3.5 w-3.5 text-brass-300" />
                Download Spoiler-Free JSON
              </button>

              {auth?.cloudEnabled && auth.user && (
                <button
                  type="button"
                  disabled={busy === "share"}
                  onClick={() => void handlePublishShare()}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-plumbob-400/50 bg-plumbob-500/18 px-3 py-1.5 font-semibold text-plumbob-200 transition hover:bg-plumbob-500/28 disabled:opacity-50"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {busy === "share"
                    ? "Publishing..."
                    : activeShareForCurrent
                      ? "Update Share Link"
                      : "Create Share Link"}
                </button>
              )}
            </div>

            {activeShareForCurrent && (
              <div className="mt-2 flex items-center justify-between gap-2 rounded-[3px] border border-plumbob-400/35 bg-velvet-950/90 px-2.5 py-1.5">
                <code className="truncate text-[11px] text-plumbob-200">
                  {`${window.location.origin}/?share=${activeShareForCurrent.slug}`}
                </code>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyLink(activeShareForCurrent.slug)}
                    className="rounded-[2px] p-1 text-parchment-300 hover:bg-velvet-800 hover:text-parchment-50"
                    title="Copy link"
                  >
                    {copiedSlug === activeShareForCurrent.slug ? (
                      <Check className="h-3.5 w-3.5 text-plumbob-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busy === `revoke:${activeShareForCurrent.slug}`}
                    onClick={() => void handleRevokeShare(activeShareForCurrent.slug)}
                    className="rounded-[2px] p-1 text-parchment-400 hover:bg-velvet-800 hover:text-rose-300"
                    title="Revoke share link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Cloud account section */}
          {loading ? (
            <p className="py-4 text-center text-parchment-400">Checking cloud sync...</p>
          ) : !auth?.cloudEnabled ? (
            <section className="pt-4 text-[11px] text-parchment-400">
              <p className="font-semibold text-parchment-200">Local-only mode</p>
              <p className="mt-1 leading-relaxed">
                Your trees are saved directly in this browser. Cloud sync and hosted share links
                turn on automatically when deployed to Cloudflare Pages with D1 configured.
              </p>
            </section>
          ) : !auth.user ? (
            <section className="space-y-3 pt-4">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-brass-300 uppercase">
                  Optional Cloud Sync
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-parchment-400">
                  Sign in to back up trees across devices and publish read-only share links.
                  Local mode stays free and offline without an account.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {auth.providers.discord && (
                  <a
                    href="/api/auth/discord"
                    className="inline-flex items-center gap-2 rounded-[3px] border border-indigo-400/40 bg-indigo-500/20 px-3.5 py-2 font-semibold text-indigo-100 transition hover:bg-indigo-500/30"
                  >
                    Continue with Discord
                  </a>
                )}
                {auth.providers.google && (
                  <a
                    href="/api/auth/google"
                    className="inline-flex items-center gap-2 rounded-[3px] border border-brass-400/28 bg-velvet-850 px-3.5 py-2 font-semibold text-parchment-100 transition hover:border-brass-300/60"
                  >
                    Continue with Google
                  </a>
                )}
                {!auth.providers.discord && !auth.providers.google && (
                  <p className="text-[11px] text-parchment-400">
                    OAuth providers are not configured on this server yet.
                  </p>
                )}
              </div>
            </section>
          ) : (
            <section className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {auth.user.avatarUrl ? (
                    <img
                      src={auth.user.avatarUrl}
                      alt={auth.user.displayName}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-[2px] border border-brass-400/40 object-cover"
                    />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-plumbob-400" />
                  )}
                  <span className="font-semibold text-parchment-100">
                    {auth.user.displayName}
                  </span>
                  <span className="rounded-[2px] bg-velvet-850 px-1.5 py-0.5 font-mono text-[10px] uppercase text-parchment-400">
                    {auth.user.provider}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy === "logout"}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 rounded-[3px] px-2 py-1 text-[11px] text-parchment-400 transition hover:bg-velvet-800 hover:text-parchment-100"
                >
                  <LogOut className="h-3 w-3" />
                  Sign out
                </button>
              </div>

              <button
                type="button"
                disabled={busy === "sync-up"}
                onClick={() => void handleSyncUp()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[3px] border border-brass-400/40 bg-brass-500/15 px-3 py-2 font-semibold text-brass-200 transition hover:bg-brass-500/25 disabled:opacity-50"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                {busy === "sync-up"
                  ? "Uploading..."
                  : `Sync "${workspace.profile.name}" to Cloud`}
              </button>

              {cloudTrees.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="font-mono text-[10px] font-semibold tracking-wider text-parchment-400 uppercase">
                    Synced Trees ({cloudTrees.length})
                  </p>
                  <div className="divide-y divide-brass-400/14 border-y border-brass-400/18">
                    {cloudTrees.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display truncate font-semibold text-parchment-100">
                            {t.name}
                          </p>
                          <p className="font-mono text-[10px] text-parchment-400">
                            {t.simCount} Sims · Updated{" "}
                            {new Date(t.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy === `pull:${t.id}`}
                            onClick={() => void handlePull(t.id)}
                            className="inline-flex items-center gap-1 rounded-[3px] border border-brass-400/28 bg-velvet-850 px-2 py-1 text-[11px] text-parchment-200 hover:border-plumbob-400/50"
                          >
                            <CloudDownload className="h-3 w-3" />
                            Load
                          </button>
                          <button
                            type="button"
                            disabled={busy === `del:${t.id}`}
                            onClick={() => void handleDeleteCloud(t.id)}
                            className="rounded-[3px] p-1 text-parchment-400 hover:bg-velvet-800 hover:text-rose-300"
                            title="Delete cloud copy"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
