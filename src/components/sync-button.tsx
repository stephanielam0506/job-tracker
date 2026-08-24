"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";

interface SyncStatus {
  status: "idle" | "running" | "error";
  phase: string | null;
  fetched: number;
  total: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export function SyncButton() {
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const router = useRouter();
  const prevStatusRef = useRef<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/sync/status");
      if (res.ok) {
        const data: SyncStatus = await res.json();
        setSyncStatus(data);

        // Refresh page data when sync finishes
        if (
          prevStatusRef.current === "running" &&
          data.status !== "running"
        ) {
          router.refresh();
        }
        prevStatusRef.current = data.status;
      }
    } catch {
      // ignore fetch errors
    }
  }, [router]);

  useEffect(() => {
    const initialFetch = window.setTimeout(() => {
      void fetchStatus();
    }, 0);
    return () => window.clearTimeout(initialFetch);
  }, [fetchStatus]);

  useEffect(() => {
    if (syncStatus?.status !== "running") return;

    const interval = setInterval(fetchStatus, 1500);
    return () => clearInterval(interval);
  }, [syncStatus?.status, fetchStatus]);

  const startSync = async () => {
    setIsStarting(true);
    setApiError(null);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      if (res.ok) {
        setSyncStatus((prev) =>
          prev ? { ...prev, status: "running", phase: "fetching" } : null
        );
      } else if (res.status === 409) {
        // Already in progress — poll current status
        await fetchStatus();
      } else {
        const body = await res.json().catch(() => ({}));
        setApiError(body.error ?? `Request failed (${res.status})`);
      }
    } catch {
      setApiError("Could not reach the server. Is the dev server running?");
    } finally {
      setIsStarting(false);
    }
  };

  const isRunning = syncStatus?.status === "running";
  const hasError = syncStatus?.status === "error";

  return (
    <div className="space-y-2">
      <button
        onClick={startSync}
        disabled={isRunning || isStarting}
        className="rounded-full bg-[#0071e3] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2"
      >
        {isRunning ? "Syncing..." : isStarting ? "Starting..." : "Sync Gmail"}
      </button>

      {apiError && (
        <p className="text-xs text-red-600">{apiError}</p>
      )}

      {isRunning && syncStatus && (
        <div className="space-y-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-[#e8e8ed]">
            <div
              className="h-full rounded-full bg-[#0071e3] transition-all duration-300"
              style={{
                width: `${syncStatus.total > 0 ? (syncStatus.fetched / syncStatus.total) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="text-xs text-gray-500">
            {syncStatus.phase === "fetching" &&
              `Fetching emails... ${syncStatus.fetched}/${syncStatus.total}`}
            {syncStatus.phase === "classifying" && "Classifying emails..."}
            {syncStatus.phase === "extracting" && "Extracting job info..."}
          </p>
        </div>
      )}

      {hasError && syncStatus?.lastError && (
        <p className="text-xs text-red-600">
          {syncStatus.lastError === "reauth"
            ? "Gmail connection expired. Please sign out and reconnect."
            : `Sync error: ${syncStatus.lastError}`}
        </p>
      )}

      {syncStatus?.lastSyncedAt && !isRunning && !hasError && (
        <p className="text-xs text-gray-400">
          Last synced:{" "}
          {new Date(syncStatus.lastSyncedAt).toLocaleString()}
        </p>
      )}
    </div>
  );
}
