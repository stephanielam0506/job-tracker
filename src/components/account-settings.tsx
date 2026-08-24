"use client";

import { ChangeEvent, FormEvent, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveAccountPreferences } from "@/actions/account";
import {
  JOB_TYPE_LABELS,
  JOB_TYPE_VALUES,
  type AccountPreferencesInput,
  WORK_ARRANGEMENT_VALUES,
} from "@/lib/account/profile";
import type { AccountData } from "@/lib/account/data";

type AccountSettingsProps = {
  user: { name: string | null; email: string | null };
  data: AccountData;
  isDemo: boolean;
};

const arrangementLabels: Record<(typeof WORK_ARRANGEMENT_VALUES)[number], string> = {
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  ONSITE: "On-site",
};

export function AccountSettings({ user, data, isDemo }: AccountSettingsProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [locationDraft, setLocationDraft] = useState("");
  const [form, setForm] = useState<AccountPreferencesInput>(data.profile);

  const updateField = <K extends keyof AccountPreferencesInput>(
    key: K,
    value: AccountPreferencesInput[K]
  ) => setForm((current) => ({ ...current, [key]: value }));

  const addPreference = (field: "preferredJobTitles" | "preferredLocations", value: string) => {
    const normalized = value.trim();
    if (!normalized || form[field].some((item) => item.toLowerCase() === normalized.toLowerCase())) return;
    updateField(field, [...form[field], normalized].slice(0, 12));
  };

  const removePreference = (field: "preferredJobTitles" | "preferredLocations", value: string) => {
    updateField(field, form[field].filter((item) => item !== value));
  };

  const submitPreferences = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      try {
        await saveAccountPreferences(form);
        setFeedback("Your job-search preferences are saved.");
        router.refresh();
      } catch (error) {
        setFeedback(error instanceof Error ? error.message : "Could not save your preferences.");
      }
    });
  };

  const uploadResume = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFeedback(null);
    setIsUploading(true);
    try {
      const body = new FormData();
      body.append("resume", file);
      const response = await fetch("/api/resume", { method: "POST", body });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "Could not upload this resume.");
      setFeedback("Resume uploaded. It is now your current document.");
      router.refresh();
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Could not upload this resume.");
    } finally {
      setIsUploading(false);
    }
  };

  const currentResume = data.resumes.find((resume) => resume.isCurrent);

  return (
    <div className="space-y-7">
      <section className="overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_18px_50px_rgba(0,0,0,0.05)]">
        <div className="grid gap-7 bg-[radial-gradient(circle_at_top_left,_rgba(0,113,227,0.15),_transparent_38%),linear-gradient(135deg,_#ffffff,_#f5f8ff)] px-6 py-8 sm:px-9 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="text-sm font-semibold tracking-tight text-[#0071e3]">Personal account</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[#1d1d1f] sm:text-4xl">Make every search feel more like yours.</h2>
            <p className="mt-3 max-w-xl text-[15px] leading-7 text-[#6e6e73]">Keep your resume and search preferences together, so the tracker reflects the work you want next.</p>
          </div>
          <div className="rounded-2xl border border-white/80 bg-white/85 p-5 backdrop-blur-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#86868b]">Signed in as</p>
            <p className="mt-2 truncate text-lg font-semibold tracking-[-0.02em] text-[#1d1d1f]">{user.name || "Job seeker"}</p>
            <p className="mt-1 truncate text-sm text-[#6e6e73]">{user.email || "Demo account"}</p>
          </div>
        </div>
      </section>

      {feedback && <p aria-live="polite" className="rounded-2xl border border-[#0071e3]/20 bg-[#f5f8ff] px-4 py-3 text-sm font-medium text-[#1d1d1f]">{feedback}</p>}

      <section className="grid gap-7 lg:grid-cols-[0.92fr_1.08fr]">
        <div className="space-y-7">
          <div className="rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_10px_28px_rgba(0,0,0,0.04)] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1d1d1f]">Your resume</p>
                <p className="mt-1 text-sm leading-6 text-[#6e6e73]">PDF, DOC, or DOCX. Up to 8 MB.</p>
              </div>
              <span className="rounded-full bg-[#f5f5f7] px-2.5 py-1 text-xs font-semibold text-[#6e6e73]">Private</span>
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-black/[0.15] bg-[#fbfbfd] p-5">
              {currentResume ? (
                <div>
                  <p className="truncate text-sm font-semibold text-[#1d1d1f]">{currentResume.fileName}</p>
                  <p className="mt-1 text-xs text-[#86868b]">Current resume · {formatBytes(currentResume.sizeBytes)} · uploaded {currentResume.uploadedAt.toLocaleDateString()}</p>
                  <a href={`/api/resume/${currentResume.id}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-[#0071e3] hover:text-[#005bb5] focus:outline-none focus:underline">View current resume</a>
                </div>
              ) : (
                <p className="text-sm leading-6 text-[#6e6e73]">No resume uploaded yet. Add one when you are ready.</p>
              )}
              <div className="mt-4">
                <button type="button" onClick={() => inputRef.current?.click()} disabled={isUploading} className="rounded-full bg-[#1d1d1f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">{isUploading ? "Uploading…" : currentResume ? "Replace resume" : "Upload resume"}</button>
                <input ref={inputRef} type="file" accept="application/pdf,.pdf,application/msword,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx" className="sr-only" onChange={uploadResume} />
              </div>
            </div>
            {data.resumes.length > 1 && <p className="mt-3 text-xs leading-5 text-[#86868b]">{data.resumes.length - 1} earlier version{data.resumes.length - 1 === 1 ? "" : "s"} retained for your reference.</p>}
          </div>

          <div className="rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_10px_28px_rgba(0,0,0,0.04)] sm:p-7">
            <p className="text-sm font-semibold text-[#1d1d1f]">Account & privacy</p>
            <dl className="mt-5 space-y-4 text-sm">
              <div className="flex items-start justify-between gap-5"><dt className="text-[#6e6e73]">Sign-in</dt><dd className="text-right font-medium text-[#1d1d1f]">{isDemo ? "Demo workspace" : "Google account"}</dd></div>
              <div className="flex items-start justify-between gap-5"><dt className="text-[#6e6e73]">Email access</dt><dd className="max-w-48 text-right font-medium text-[#1d1d1f]">Read-only, for application tracking</dd></div>
              <div className="flex items-start justify-between gap-5"><dt className="text-[#6e6e73]">Resume access</dt><dd className="max-w-48 text-right font-medium text-[#1d1d1f]">Only available to your signed-in account</dd></div>
            </dl>
          </div>
        </div>

        <form onSubmit={submitPreferences} className="rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_10px_28px_rgba(0,0,0,0.04)] sm:p-7">
          <div>
            <p className="text-sm font-semibold text-[#1d1d1f]">Job preferences</p>
            <p className="mt-1 text-sm leading-6 text-[#6e6e73]">Set the roles and conditions that matter to you. These are yours to update anytime.</p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="block"><span className="text-sm font-medium text-[#1d1d1f]">Display name</span><input value={form.displayName} maxLength={100} onChange={(event) => updateField("displayName", event.target.value)} placeholder="Your name" className="mt-2 w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label><label className="block"><span className="text-sm font-medium text-[#1d1d1f]">Professional headline <span className="font-normal text-[#86868b]">(optional)</span></span><input value={form.headline} maxLength={180} onChange={(event) => updateField("headline", event.target.value)} placeholder="e.g. Early-career software engineer" className="mt-2 w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label></div>

          <PreferenceEditor label="Target job titles" placeholder="Add a title and press Enter" values={form.preferredJobTitles} draft={titleDraft} setDraft={setTitleDraft} onAdd={(value) => addPreference("preferredJobTitles", value)} onRemove={(value) => removePreference("preferredJobTitles", value)} />
          <PreferenceEditor label="Preferred locations" placeholder="Add a location and press Enter" values={form.preferredLocations} draft={locationDraft} setDraft={setLocationDraft} onAdd={(value) => addPreference("preferredLocations", value)} onRemove={(value) => removePreference("preferredLocations", value)} />

          <fieldset className="mt-6"><legend className="text-sm font-medium text-[#1d1d1f]">Job type</legend><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{JOB_TYPE_VALUES.map((type) => <label key={type} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${form.preferredJobTypes.includes(type) ? "border-[#0071e3] bg-[#f5f8ff] text-[#1d1d1f]" : "border-black/[0.10] text-[#6e6e73] hover:bg-[#f5f5f7]"}`}><input type="checkbox" checked={form.preferredJobTypes.includes(type)} onChange={(event) => updateField("preferredJobTypes", event.target.checked ? [...form.preferredJobTypes, type] : form.preferredJobTypes.filter((item) => item !== type))} className="accent-[#0071e3]" />{JOB_TYPE_LABELS[type]}</label>)}</div></fieldset>

          <fieldset className="mt-6"><legend className="text-sm font-medium text-[#1d1d1f]">Preferred arrangement</legend><div className="mt-3 flex flex-wrap gap-2">{WORK_ARRANGEMENT_VALUES.map((value) => <label key={value} className={`cursor-pointer rounded-full px-4 py-2.5 text-sm font-medium transition ${form.workArrangement === value ? "bg-[#1d1d1f] text-white" : "bg-[#f5f5f7] text-[#424245] hover:bg-[#e8e8ed]"}`}><input type="radio" name="arrangement" value={value} checked={form.workArrangement === value} onChange={() => updateField("workArrangement", value)} className="sr-only" />{arrangementLabels[value]}</label>)}</div></fieldset>

          <div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="block"><span className="text-sm font-medium text-[#1d1d1f]">Minimum salary <span className="font-normal text-[#86868b]">(optional)</span></span><input value={form.minimumSalary} maxLength={80} onChange={(event) => updateField("minimumSalary", event.target.value)} placeholder="e.g. HK$25,000/month" className="mt-2 w-full rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label></div>
          <label className="mt-6 block"><span className="text-sm font-medium text-[#1d1d1f]">Search notes <span className="font-normal text-[#86868b]">(optional)</span></span><textarea value={form.searchNotes} maxLength={2000} rows={4} onChange={(event) => updateField("searchNotes", event.target.value)} placeholder="Anything you want to remember about the roles, teams, or conditions you value." className="mt-2 w-full resize-y rounded-xl border border-black/[0.12] bg-white px-3.5 py-3 text-sm leading-6 text-[#1d1d1f] placeholder:text-[#86868b] focus:border-[#0071e3] focus:outline-none focus:ring-3 focus:ring-[#0071e3]/15" /></label>

          <fieldset className="mt-6 space-y-3"><legend className="text-sm font-medium text-[#1d1d1f]">Notifications</legend><Toggle label="Show job discovery reminders" checked={form.receiveJobAlerts} onChange={(checked) => updateField("receiveJobAlerts", checked)} /><Toggle label="Include my weekly review prompt" checked={form.receiveWeeklyReview} onChange={(checked) => updateField("receiveWeeklyReview", checked)} /></fieldset>

          <div className="mt-7 flex items-center justify-between gap-4 border-t border-black/[0.06] pt-5"><p className="text-xs leading-5 text-[#86868b]">Preferences are private and do not apply to jobs automatically.</p><button type="submit" disabled={isPending} className="shrink-0 rounded-full bg-[#0071e3] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0077ed] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">{isPending ? "Saving…" : "Save preferences"}</button></div>
        </form>
      </section>
    </div>
  );
}

function PreferenceEditor({ label, placeholder, values, draft, setDraft, onAdd, onRemove }: { label: string; placeholder: string; values: string[]; draft: string; setDraft: (value: string) => void; onAdd: (value: string) => void; onRemove: (value: string) => void }) {
  return <div className="mt-6"><p className="text-sm font-medium text-[#1d1d1f]">{label}</p><div className="mt-2 rounded-xl border border-black/[0.12] bg-white p-2 focus-within:border-[#0071e3] focus-within:ring-3 focus-within:ring-[#0071e3]/15"><div className="flex flex-wrap gap-2">{values.map((value) => <span key={value} className="inline-flex items-center gap-1 rounded-full bg-[#f5f5f7] px-3 py-1.5 text-sm text-[#424245]">{value}<button type="button" onClick={() => onRemove(value)} aria-label={`Remove ${value}`} className="ml-0.5 text-[#86868b] hover:text-[#1d1d1f] focus:outline-none">×</button></span>)}<input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); onAdd(draft); setDraft(""); } }} onBlur={() => { if (draft.trim()) { onAdd(draft); setDraft(""); } }} placeholder={values.length ? "Add another" : placeholder} className="min-w-40 flex-1 bg-transparent px-2 py-1 text-sm text-[#1d1d1f] placeholder:text-[#86868b] focus:outline-none" /></div></div><p className="mt-2 text-xs text-[#86868b]">Press Enter or comma to add an item.</p></div>;
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-black/[0.08] bg-[#fbfbfd] px-4 py-3 text-sm text-[#424245]"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-9 accent-[#0071e3]" /></label>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
