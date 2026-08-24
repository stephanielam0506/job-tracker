"use client";

import { FormEvent, useState, useTransition } from "react";
import Link from "next/link";
import { importAuthorizedSource, type ImportSummary } from "@/actions/jobs";
import type { AuthorizedSource } from "@/lib/jobs/authorized-sources";

const sourceOptions: Array<{ value: AuthorizedSource; label: string; hint: string; example: string }> = [
  { value: "GREENHOUSE", label: "Greenhouse public board", hint: "Uses the documented public Job Board API. Enter the employer board token from its careers URL.", example: "e.g. companyname" },
  { value: "LEVER", label: "Lever public postings", hint: "Uses Lever’s documented public Postings API. Enter the employer site name from jobs.lever.co.", example: "e.g. companyname" },
];

export function AuthorizedSourceImport() {
  const [isPending, startTransition] = useTransition();
  const [source, setSource] = useState<AuthorizedSource>("GREENHOUSE");
  const [company, setCompany] = useState("");
  const [boardToken, setBoardToken] = useState("");
  const [location, setLocation] = useState("Hong Kong");
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = sourceOptions.find((option) => option.value === source)!;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSummary(null);
    startTransition(async () => {
      try {
        const result = await importAuthorizedSource({ source, company, boardToken, location });
        setSummary(result);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not import this public job feed.");
      }
    });
  };

  return <section className="rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.04)] sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-[#1d1d1f]">Import from a public employer feed</p><p className="mt-1 max-w-2xl text-sm leading-6 text-[#6e6e73]">This is a user-triggered request to a documented employer ATS feed. It saves listings through your private duplicate-safe workspace and never submits an application.</p></div><span className="rounded-full bg-[#eefbf3] px-2.5 py-1 text-xs font-semibold text-[#137333]">Permitted feeds only</span></div>

<form onSubmit={submit} className="mt-7 space-y-5"><fieldset><legend className="text-sm font-medium text-[#1d1d1f]">Choose source</legend><div className="mt-3 grid gap-3 sm:grid-cols-2">{sourceOptions.map((option) => <label key={option.value} className={`cursor-pointer rounded-2xl border p-4 transition ${source === option.value ? "border-[#0071e3] bg-[#f5f8ff]" : "border-black/[0.10] hover:bg-[#fbfbfd]"}`}><input type="radio" name="source" value={option.value} checked={source === option.value} onChange={() => setSource(option.value)} className="sr-only" /><span className="block text-sm font-semibold text-[#1d1d1f]">{option.label}</span><span className="mt-1 block text-xs leading-5 text-[#6e6e73]">{option.hint}</span></label>)}</div></fieldset>
<div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="text-sm font-medium text-[#1d1d1f]">Employer name</span><input required value={company} onChange={(event) => setCompany(event.target.value)} placeholder="e.g. Example Hong Kong Ltd" className="mt-2 w-full rounded-xl border border-black/[0.12] px-3.5 py-3 text-sm focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label><label className="block"><span className="text-sm font-medium text-[#1d1d1f]">Board token or site name</span><input required value={boardToken} onChange={(event) => setBoardToken(event.target.value)} placeholder={selected.example} pattern="[A-Za-z0-9_-]+" className="mt-2 w-full rounded-xl border border-black/[0.12] px-3.5 py-3 text-sm focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /><span className="mt-1.5 block text-xs text-[#86868b]">{selected.hint}</span></label></div>
<label className="block max-w-sm"><span className="text-sm font-medium text-[#1d1d1f]">Location filter <span className="font-normal text-[#86868b]">(optional)</span></span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Hong Kong" className="mt-2 w-full rounded-xl border border-black/[0.12] px-3.5 py-3 text-sm focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label>
<div className="flex flex-wrap items-center gap-4 border-t border-black/[0.06] pt-5"><button type="submit" disabled={isPending} className="rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">{isPending ? "Importing…" : "Import public listings"}</button><p className="text-xs leading-5 text-[#86868b]">Maximum 250 published listings per request. <Link href="/jobs" className="font-semibold text-[#0071e3] hover:underline">View imported jobs</Link>.</p></div></form>
{error && <p role="alert" className="mt-5 rounded-2xl border border-[#b42318]/20 bg-[#fff5f4] px-4 py-3 text-sm text-[#b42318]">{error}</p>}
{summary && <div className="mt-5 rounded-2xl border border-[#0071e3]/20 bg-[#f5f8ff] p-4"><p className="text-sm font-semibold text-[#1d1d1f]">Import complete</p><div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><SummaryMetric label="Received" value={summary.received} /><SummaryMetric label="New listings" value={summary.newListings} /><SummaryMetric label="New snapshots" value={summary.newSnapshots} /><SummaryMetric label="Unchanged" value={summary.unchanged} /></div>{summary.rejected > 0 && <p className="mt-3 text-xs leading-5 text-[#6e6e73]">{summary.rejected} record(s) were rejected. {summary.errors.join(" ")}</p>}</div>}
</section>;
}

function SummaryMetric({ label, value }: { label: string; value: number }) { return <div><p className="text-xl font-semibold tracking-[-0.03em] text-[#0071e3]">{value}</p><p className="mt-0.5 text-xs text-[#6e6e73]">{label}</p></div>; }
