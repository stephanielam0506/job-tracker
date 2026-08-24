"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addJobSearchActivity,
  saveWeeklyPlan,
} from "@/actions/weekly-compass";
import type { CompassProgress } from "@/lib/weekly-compass";
import type { WeeklyCompassData } from "@/lib/weekly-compass-data";

interface WeeklyCompassProps {
  data: WeeklyCompassData;
}

const LANE_STYLES: Record<CompassProgress["lane"], { accent: string; bar: string }> = {
  APPLY: { accent: "text-blue-700", bar: "bg-blue-500" },
  CONNECT: { accent: "text-teal-700", bar: "bg-teal-500" },
  BUILD: { accent: "text-violet-700", bar: "bg-violet-500" },
};

function formatHongKongDate(date: Date): string {
  return new Intl.DateTimeFormat("en-HK", {
    timeZone: "Asia/Hong_Kong",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function WeeklyCompass({ data }: WeeklyCompassProps) {
  const router = useRouter();
  const [isEditingPlan, setIsEditingPlan] = useState(false);
  const [focus, setFocus] = useState(data.focus);
  const [targets, setTargets] = useState(data.targets);
  const [activityType, setActivityType] = useState<"CONNECT" | "BUILD">("CONNECT");
  const [activityNote, setActivityNote] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const savePlan = () => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await saveWeeklyPlan({
          focus,
          applicationTarget: targets.application,
          connectionTarget: targets.connection,
          learningTarget: targets.learning,
        });
        setIsEditingPlan(false);
        setFeedback("Your weekly compass is saved.");
        router.refresh();
      } catch (error) {
        setFeedback(
          error instanceof Error ? error.message : "Could not save your weekly plan."
        );
      }
    });
  };

  const addActivity = () => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await addJobSearchActivity({
          type: activityType,
          note: activityNote,
          applicationId: applicationId || undefined,
        });
        setActivityNote("");
        setApplicationId("");
        setFeedback(
          activityType === "CONNECT"
            ? "Connection activity added."
            : "Build activity added."
        );
        router.refresh();
      } catch (error) {
        setFeedback(
          error instanceof Error ? error.message : "Could not add that activity."
        );
      }
    });
  };

  return (
    <section
      aria-labelledby="weekly-compass-heading"
      className="mb-8 overflow-hidden rounded-[28px] border border-black/[0.07] bg-white shadow-[0_18px_50px_rgba(0,0,0,0.05)]"
    >
      <div className="border-b border-black/[0.06] bg-[radial-gradient(circle_at_top_left,_rgba(0,113,227,0.15),_transparent_36%),linear-gradient(135deg,_#ffffff,_#f5f8ff)] px-6 py-7 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0071e3]">
              Weekly Compass
            </p>
            <h2 id="weekly-compass-heading" className="mt-1 text-2xl font-semibold tracking-[-0.04em] text-[#1d1d1f]">
              A calmer way to move your search forward
            </h2>
            <p className="mt-2 max-w-2xl text-[15px] leading-6 text-[#6e6e73]">
              Set a gentle focus, keep your momentum balanced, and choose one manageable next step.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              if (!isEditingPlan) {
                setFocus(data.focus);
                setTargets(data.targets);
              }
              setIsEditingPlan((editing) => !editing);
            }}
            className="shrink-0 rounded-full border border-black/[0.12] bg-white px-4 py-2.5 text-sm font-semibold text-[#1d1d1f] transition hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2"
          >
            {isEditingPlan ? "Close editor" : "Edit week"}
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-white/80 bg-white/85 p-5 backdrop-blur-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#86868b]">This week’s focus</p>
          {isEditingPlan ? (
            <label className="mt-2 block">
              <span className="sr-only">Weekly focus</span>
              <textarea
                value={focus}
                onChange={(event) => setFocus(event.target.value)}
                maxLength={240}
                rows={2}
                placeholder="For example: Prioritize junior data and AI workflow roles."
                className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </label>
          ) : (
            <p className="mt-1.5 text-[17px] font-medium tracking-[-0.02em] text-[#1d1d1f]">
              {data.focus || "Choose a focus that makes this week feel meaningful."}
            </p>
          )}
        </div>
      </div>

      <div className="px-5 py-5 sm:px-6">
        {isEditingPlan && (
          <div className="mb-5 rounded-2xl border border-black/[0.07] bg-[#fbfbfd] p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <TargetInput
                label="Apply"
                value={targets.application}
                onChange={(value) => setTargets((current) => ({ ...current, application: value }))}
              />
              <TargetInput
                label="Connect"
                value={targets.connection}
                onChange={(value) => setTargets((current) => ({ ...current, connection: value }))}
              />
              <TargetInput
                label="Build"
                value={targets.learning}
                onChange={(value) => setTargets((current) => ({ ...current, learning: value }))}
              />
              <button
                type="button"
                disabled={isPending}
                onClick={savePlan}
                className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                {isPending ? "Saving…" : "Save this week"}
              </button>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Targets are gentle guideposts, not daily quotas. Set a lane to 0 if it is not a focus this week.
            </p>
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {data.progress.map((lane) => {
            const percentage =
              lane.target === 0 ? 0 : Math.min(100, Math.round((lane.completed / lane.target) * 100));
            const style = LANE_STYLES[lane.lane];
            const source =
              lane.lane === "APPLY"
                ? "Automatic from applications this week"
                : "Logged as a meaningful activity";

            return (
              <div key={lane.lane} className="rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_6px_18px_rgba(0,0,0,0.03)]">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className={`font-semibold ${style.accent}`}>{lane.label}</h3>
                  <span className="text-sm font-semibold text-slate-800">
                    {lane.completed} <span className="font-normal text-slate-500">/ {lane.target}</span>
                  </span>
                </div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#e8e8ed]" aria-hidden="true">
                  <div className={`h-full rounded-full transition-all duration-300 ${style.bar}`} style={{ width: `${percentage}%` }} />
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{source}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl border border-[#0071e3]/15 bg-[#f5f8ff] px-5 py-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0071e3]">Today’s anchor</p>
          <p className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[#1d1d1f]">{data.anchor.message}</p>
          <p className="mt-1 text-sm text-[#6e6e73]">
            One helpful action is enough. There is no streak to maintain.
          </p>
        </div>

        <form
          className="mt-5 rounded-2xl border border-black/[0.07] bg-[#fbfbfd] p-5"
          onSubmit={(event) => {
            event.preventDefault();
            addActivity();
          }}
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <label className="block min-w-36">
              <span className="text-sm font-medium text-slate-800">Add a small win</span>
              <select
                value={activityType}
                onChange={(event) => setActivityType(event.target.value as "CONNECT" | "BUILD")}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="CONNECT">Connect</option>
                <option value="BUILD">Build</option>
              </select>
            </label>
            <label className="block min-w-0 flex-1">
              <span className="text-sm font-medium text-slate-800">What did you do? <span className="font-normal text-slate-500">(optional)</span></span>
              <input
                type="text"
                value={activityNote}
                onChange={(event) => setActivityNote(event.target.value)}
                maxLength={500}
                placeholder="For example: Sent a follow-up to a recruiter"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </label>
            <label className="block min-w-0 lg:w-56">
              <span className="text-sm font-medium text-slate-800">Link an application <span className="font-normal text-slate-500">(optional)</span></span>
              <select
                value={applicationId}
                onChange={(event) => setApplicationId(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">No linked application</option>
                {data.applicationsForLinking.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.company} — {application.role}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isPending}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-slate-700 focus:ring-offset-2"
            >
              {isPending ? "Adding…" : "Add activity"}
            </button>
          </div>
        </form>

        {feedback && (
          <p aria-live="polite" className="mt-3 text-sm font-medium text-slate-700">
            {feedback}
          </p>
        )}

        {data.activities.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-slate-800">This week’s moments</h3>
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {data.activities.slice(0, 5).map((activity) => (
                <li key={activity.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">
                      {activity.type === "CONNECT" ? "Connect" : "Build"}
                      {activity.note ? ` · ${activity.note}` : " activity"}
                    </p>
                    {activity.application && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Linked to {activity.application.company} — {activity.application.role}
                      </p>
                    )}
                  </div>
                  <time className="shrink-0 text-xs text-slate-500" dateTime={activity.occurredAt.toISOString()}>
                    {formatHongKongDate(activity.occurredAt)}
                  </time>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function TargetInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block flex-1">
      <span className="text-sm font-medium text-slate-800">{label} target</span>
      <input
        type="number"
        min="0"
        max="50"
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </label>
  );
}
