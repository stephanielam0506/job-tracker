"use client";

import { useCallback, useEffect, useState } from "react";
import { signIn as connectGoogle } from "next-auth/react";
import type { GmailOverview } from "@/lib/gmail/overview";

type SyncStatus = NonNullable<GmailOverview["sync"]>;

export function GmailConnectionCard({ initial, isDemo }: { initial: GmailOverview; isDemo: boolean }) {
  const [sync, setSync] = useState<SyncStatus | null>(initial.sync);
  const [isStarting, setIsStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const poll = useCallback(async () => {
    try {
      const response = await fetch("/api/sync/status");
      if (!response.ok) return;
      const next = (await response.json()) as SyncStatus;
      setSync(next);
    } catch {
      // A transient status failure should not hide the last known state.
    }
  }, []);

  useEffect(() => {
    if (sync?.status !== "running") return;
    const interval = window.setInterval(() => void poll(), 1_500);
    return () => window.clearInterval(interval);
  }, [poll, sync?.status]);

  const startSync = async () => {
    setMessage(null);
    if (!initial.connected) {
      await connectGoogle("google", { callbackUrl: "/" });
      return;
    }
    setIsStarting(true);
    try {
      const response = await fetch("/api/sync", { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok && response.status !== 409) {
        throw new Error(payload.error ?? "Could not start Gmail scanning.");
      }
      await poll();
      setMessage(response.status === 409 ? "A Gmail scan is already running." : "Gmail scan started. We’ll identify application, interview, and assessment updates.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start Gmail scanning.");
    } finally {
      setIsStarting(false);
    }
  };

  const isRunning = sync?.status === "running";
  const hasError = sync?.status === "error";
  const progress = sync?.total ? Math.min(100, Math.round((sync.fetched / sync.total) * 100)) : 0;
  const primaryLabel = isRunning ? "Scanning Gmail…" : isStarting ? "Starting scan…" : initial.connected ? "Scan Gmail now" : "Connect Gmail to scan";

  return (
    <section className="mb-8 overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_16px_46px_rgba(0,0,0,0.05)]">
      <div className="grid gap-6 bg-[radial-gradient(circle_at_top_right,_rgba(0,113,227,0.16),_transparent_36%),linear-gradient(135deg,_#ffffff,_#f7f9ff)] px-6 py-7 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#ea4335] text-sm font-semibold text-white">M</span>
            <p className="text-sm font-semibold tracking-tight text-[#0071e3]">Gmail interview progress</p>
            <StatusPill connected={initial.connected} isDemo={isDemo} running={isRunning} />
          </div>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.05em] text-[#1d1d1f]">Keep every signal in view.</h2>
          <p className="mt-2 max-w-2xl text-[15px] leading-7 text-[#6e6e73]">Use read-only Gmail access to find application, interview, assessment, offer, and recruiter updates. Nothing is sent on your behalf.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" onClick={startSync} disabled={isDemo || isRunning || isStarting} className="rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">{primaryLabel}</button>
            {isDemo && <span className="text-sm text-[#6e6e73]">Add Google OAuth credentials in <code className="rounded bg-white px-1 py-0.5 text-xs">.env.local</code> to enable a real scan.</span>}
            {!isDemo && sync?.lastSyncedAt && <span className="text-sm text-[#6e6e73]">Last scan {new Date(sync.lastSyncedAt).toLocaleString()}</span>}
          </div>
          {(message || hasError) && <p aria-live="polite" className={`mt-4 text-sm leading-6 ${hasError ? "text-[#b42318]" : "text-[#424245]"}`}>{hasError ? sync?.lastError === "reauth" ? "Your Gmail connection needs to be refreshed. Sign out, then connect with Google again." : sync?.lastError : message}</p>}
          {isRunning && <div className="mt-5 max-w-lg"><div className="flex items-center justify-between text-xs font-medium text-[#6e6e73]"><span>{sync?.phase === "fetching" ? "Finding messages" : sync?.phase === "classifying" ? "Classifying job updates" : "Extracting application details"}</span><span>{sync?.total ? `${sync.fetched}/${sync.total}` : "Preparing"}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8e8ed]"><div className="h-full rounded-full bg-[#0071e3] transition-[width] duration-300" style={{ width: `${progress}%` }} /></div></div>}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
          <Metric value={initial.jobEmails} label="Job updates" />
          <Metric value={initial.interviewEmails} label="Interviews & tests" accent />
          <Metric value={initial.offerEmails} label="Offers" />
          <Metric value={initial.applications} label="Tracked roles" />
        </div>
      </div>
    </section>
  );
}

function StatusPill({ connected, isDemo, running }: { connected: boolean; isDemo: boolean; running: boolean }) {
  const label = isDemo ? "Demo mode" : running ? "Scanning" : connected ? "Connected" : "Needs connection";
  const color = isDemo ? "bg-[#fff8e1] text-[#8a5700]" : running ? "bg-[#eaf4ff] text-[#0071e3]" : connected ? "bg-[#eefbf3] text-[#137333]" : "bg-[#fff1f0] text-[#b42318]";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{label}</span>;
}

function Metric({ value, label, accent = false }: { value: number; label: string; accent?: boolean }) {
  return <div className={`rounded-2xl border p-4 ${accent ? "border-[#0071e3]/20 bg-[#f5f8ff]" : "border-black/[0.07] bg-white/80"}`}><p className={`text-2xl font-semibold tracking-[-0.04em] ${accent ? "text-[#0071e3]" : "text-[#1d1d1f]"}`}>{value}</p><p className="mt-1 text-xs font-medium leading-5 text-[#6e6e73]">{label}</p></div>;
}
