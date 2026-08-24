"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addJobToApplicationTracker,
  addManualJob,
  importJobListings,
  updateJobDecision,
  type ImportSummary,
} from "@/actions/jobs";
import type { JobDiscoveryData } from "@/lib/jobs/data";

type DecisionFilter = "ALL" | "SAVED" | "SKIPPED" | "APPLIED";

interface JobDiscoveryProps {
  data: JobDiscoveryData;
}

const decisionStyles = {
  SAVED: "bg-blue-50 text-blue-700 ring-blue-600/20",
  SKIPPED: "bg-gray-100 text-gray-600 ring-gray-500/20",
  APPLIED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
} as const;

function summaryMessage(summary: ImportSummary): string {
  const parts = [
    `${summary.newListings} new listing${summary.newListings === 1 ? "" : "s"}`,
    `${summary.newSnapshots} new snapshot${summary.newSnapshots === 1 ? "" : "s"}`,
  ];
  if (summary.unchanged) parts.push(`${summary.unchanged} unchanged`);
  if (summary.rejected) parts.push(`${summary.rejected} rejected`);
  return `Import complete: ${parts.join(" · ")}.`;
}

export function JobDiscovery({ data }: JobDiscoveryProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<DecisionFilter>("ALL");
  const [query, setQuery] = useState("");
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [manual, setManual] = useState({
    title: "",
    company: "",
    location: "",
    salary: "",
    originalUrl: "",
    description: "",
  });

  const visibleListings = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return data.listings.filter((listing) => {
      const matchesFilter = filter === "ALL" || listing.decision === filter;
      const matchesQuery =
        !normalizedQuery ||
        listing.title.toLowerCase().includes(normalizedQuery) ||
        listing.company.toLowerCase().includes(normalizedQuery) ||
        listing.location?.toLowerCase().includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [data.listings, filter, query]);

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFeedback(null);
    setIsImporting(true);
    try {
      const raw = JSON.parse(await file.text());
      const summary = await importJobListings(raw);
      setFeedback(summaryMessage(summary));
      router.refresh();
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "Could not import that job file."
      );
    } finally {
      setIsImporting(false);
    }
  };

  const submitManualJob = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        const summary = await addManualJob(manual);
        setManual({
          title: "",
          company: "",
          location: "",
          salary: "",
          originalUrl: "",
          description: "",
        });
        setIsManualOpen(false);
        setFeedback(summaryMessage(summary));
        router.refresh();
      } catch (error) {
        setFeedback(
          error instanceof Error ? error.message : "Could not save this job."
        );
      }
    });
  };

  const changeDecision = (listingId: string, decision: "SAVED" | "SKIPPED") => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await updateJobDecision(listingId, decision);
        setFeedback(decision === "SAVED" ? "Role saved to your shortlist." : "Role moved out of your shortlist.");
        router.refresh();
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Could not update this role.");
      }
    });
  };

  const markApplied = (listingId: string) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await addJobToApplicationTracker(listingId);
        setFeedback(
          result.created
            ? "Application record added to your tracker."
            : "This role is already linked to your application tracker."
        );
        router.refresh();
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Could not link this role.");
      }
    });
  };

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.06)]">
        <div className="grid gap-8 bg-[radial-gradient(circle_at_top_left,_rgba(0,122,255,0.14),_transparent_34%),linear-gradient(135deg,_#fbfbfd,_#f3f8ff)] px-6 py-8 sm:px-9 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold tracking-tight text-blue-600">Discover jobs, on your terms</p>
            <h2 className="mt-2 max-w-xl text-3xl font-semibold tracking-[-0.04em] text-[#1d1d1f] sm:text-4xl">
              Build a considered shortlist.
            </h2>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-[#6e6e73]">
              Import a job file you are entitled to use, or add one role manually. Your source link stays visible, and you decide when an application moves into the tracker.
            </p>
          </div>
          <div className="rounded-2xl border border-white/80 bg-white/80 p-4 backdrop-blur-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#86868b]">Your discovery space</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <Metric value={data.counts.saved} label="Saved" />
              <Metric value={data.counts.applied} label="Applied" />
              <Metric value={data.counts.skipped} label="Skipped" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-black/[0.06] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-9">
          <p className="text-sm text-[#6e6e73]">
            The app does not fetch job boards. It organizes job information you provide.
          </p>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-full bg-[#0071e3] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0077ed] focus-within:outline-none focus-within:ring-2 focus-within:ring-[#0071e3] focus-within:ring-offset-2">
              {isImporting ? "Importing…" : "Import JSON"}
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                disabled={isImporting || isPending}
                onChange={handleImport}
              />
            </label>
            <button
              type="button"
              onClick={() => setIsManualOpen((open) => !open)}
              className="rounded-full border border-black/[0.12] bg-white px-4 py-2.5 text-sm font-semibold text-[#1d1d1f] transition hover:border-black/[0.24] hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2"
            >
              {isManualOpen ? "Close manual entry" : "Add a job"}
            </button>
          </div>
        </div>

        {isManualOpen && (
          <form onSubmit={submitManualJob} className="border-t border-black/[0.06] bg-[#fbfbfd] px-6 py-6 sm:px-9">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Role title" value={manual.title} required onChange={(value) => setManual((current) => ({ ...current, title: value }))} />
              <Field label="Company" value={manual.company} required onChange={(value) => setManual((current) => ({ ...current, company: value }))} />
              <Field label="Original posting URL" value={manual.originalUrl} required type="url" onChange={(value) => setManual((current) => ({ ...current, originalUrl: value }))} />
              <Field label="Location" value={manual.location} onChange={(value) => setManual((current) => ({ ...current, location: value }))} />
              <Field label="Salary" value={manual.salary} onChange={(value) => setManual((current) => ({ ...current, salary: value }))} />
              <label className="block md:col-span-2">
                <span className="text-sm font-medium text-[#1d1d1f]">Job description <span className="font-normal text-[#86868b]">(optional)</span></span>
                <textarea
                  value={manual.description}
                  maxLength={20_000}
                  rows={4}
                  onChange={(event) => setManual((current) => ({ ...current, description: event.target.value }))}
                  className="mt-2 w-full resize-y rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15"
                  placeholder="Paste details you are entitled to save for this role."
                />
              </label>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="max-w-xl text-xs leading-5 text-[#86868b]">Your application remains outside this tool. Add it to the tracker only after you have applied.</p>
              <button
                type="submit"
                disabled={isPending}
                className="shrink-0 rounded-full bg-[#1d1d1f] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2"
              >
                {isPending ? "Saving…" : "Save role"}
              </button>
            </div>
          </form>
        )}
      </section>

      <section aria-labelledby="job-list-heading" className="rounded-[28px] border border-black/[0.06] bg-white px-6 py-6 shadow-[0_12px_35px_rgba(0,0,0,0.04)] sm:px-9">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="job-list-heading" className="text-2xl font-semibold tracking-[-0.03em] text-[#1d1d1f]">Your roles</h2>
            <p className="mt-1 text-sm text-[#6e6e73]">A private collection of roles you have chosen to keep in view.</p>
          </div>
          <label className="relative block lg:w-72">
            <span className="sr-only">Search imported roles</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, company, or location"
              className="w-full rounded-full border border-black/[0.12] bg-[#fbfbfd] px-4 py-2.5 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15"
            />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter imported jobs">
          {([
            ["ALL", `All (${data.counts.all})`],
            ["SAVED", `Saved (${data.counts.saved})`],
            ["APPLIED", `Applied (${data.counts.applied})`],
            ["SKIPPED", `Skipped (${data.counts.skipped})`],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3.5 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2 ${
                filter === value
                  ? "bg-[#1d1d1f] text-white"
                  : "bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {feedback && <p aria-live="polite" className="mt-4 text-sm font-medium text-[#424245]">{feedback}</p>}

        {visibleListings.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-black/[0.14] bg-[#fbfbfd] px-6 py-14 text-center">
            <h3 className="text-lg font-semibold text-[#1d1d1f]">Your discovery space is ready.</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6e6e73]">Import a JobsDB-style JSON file or add one role manually to build a considered shortlist.</p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 xl:grid-cols-2">
            {visibleListings.map((listing) => {
              const snapshot = listing.snapshots[0];
              return (
                <article key={listing.id} className="group rounded-2xl border border-black/[0.08] bg-white p-5 transition hover:-translate-y-0.5 hover:border-black/[0.16] hover:shadow-[0_14px_32px_rgba(0,0,0,0.06)]">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#6e6e73]">{listing.company}</p>
                      <h3 className="mt-1 text-lg font-semibold leading-6 tracking-[-0.02em] text-[#1d1d1f]">{listing.title}</h3>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${decisionStyles[listing.decision]}`}>
                      {listing.decision.charAt(0) + listing.decision.slice(1).toLowerCase()}
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#6e6e73]">
                    {listing.location && <span>{listing.location}</span>}
                    {snapshot?.rawSalary && <span>{snapshot.rawSalary}</span>}
                  </div>
                  {snapshot?.description && <p className="mt-4 line-clamp-3 text-sm leading-6 text-[#6e6e73]">{snapshot.description}</p>}
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <a href={listing.originalUrl} target="_blank" rel="noreferrer" className="rounded-full border border-black/[0.12] px-3.5 py-2 text-sm font-semibold text-[#1d1d1f] transition hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">Open source</a>
                    {listing.decision !== "SAVED" && listing.decision !== "APPLIED" && <button type="button" disabled={isPending} onClick={() => changeDecision(listing.id, "SAVED")} className="rounded-full px-3.5 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">Save</button>}
                    {listing.decision !== "SKIPPED" && listing.decision !== "APPLIED" && <button type="button" disabled={isPending} onClick={() => changeDecision(listing.id, "SKIPPED")} className="rounded-full px-3.5 py-2 text-sm font-semibold text-[#6e6e73] transition hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">Skip</button>}
                    {listing.linkedApplication ? (
                      <Link href={`/applications/${listing.linkedApplication.id}`} className="rounded-full bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">View application</Link>
                    ) : (
                      <button type="button" disabled={isPending} onClick={() => markApplied(listing.id)} className="rounded-full bg-[#1d1d1f] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">I applied — add to tracker</button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl bg-[#f5f5f7] px-2 py-3"><p className="text-lg font-semibold tracking-[-0.02em] text-[#1d1d1f]">{value}</p><p className="mt-0.5 text-[11px] font-medium text-[#6e6e73]">{label}</p></div>;
}

function Field({ label, value, onChange, required = false, type = "text" }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string }) {
  return <label className="block"><span className="text-sm font-medium text-[#1d1d1f]">{label}{required && <span className="text-[#ff3b30]"> *</span>}</span><input type={type} required={required} value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label>;
}
