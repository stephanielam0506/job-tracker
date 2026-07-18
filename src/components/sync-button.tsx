"use client";

import { useState, useEffect, useCallback } from "react";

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

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/sync/status");
      if (res.ok) {
        setSyncStatus(await res.json());
      }
    } catch {
      // ignore fetch errors
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (syncStatus?.status !== "running") return;

    const interval = setInterval(fetchStatus, 1500);
    return () => clearInterval(interval);
  }, [syncStatus?.status, fetchStatus]);

  const startSync = async () => {
    setIsStarting(true);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      if (res.ok) {
        setSyncStatus((prev) =>
          prev ? { ...prev, status: "running", phase: "fetching" } : null
        );
      } else if (res.status === 409) {
        await fetchStatus();
      }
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
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isRunning ? "Syncing..." : isStarting ? "Starting..." : "Sync Gmail"}
      </button>

      {isRunning && syncStatus && (
        <div className="space-y-1">
          <div className="h-2 overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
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
