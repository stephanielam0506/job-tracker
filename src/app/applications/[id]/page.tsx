import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { StatusSelect } from "@/components/status-select";
import { DeleteButton } from "@/components/delete-button";
import { CompanySnapshotSection } from "@/components/company-snapshot";
import { InterviewPrepSection } from "@/components/interview-prep";
import { BehavioralQuestionsSection } from "@/components/behavioral-questions";
import { CompanySnapshotSchema, InterviewPrepSchema } from "@/lib/llm/schemas";
import type { ApplicationStatus } from "@/lib/types";

const EMAIL_TYPE_LABELS: Record<string, string> = {
  applied: "Application",
  recruiter_outreach: "Recruiter",
  interview: "Interview",
  oa: "Online Assessment",
  rejection: "Rejection",
  offer: "Offer",
  other: "Other",
};

const EMAIL_TYPE_COLORS: Record<string, string> = {
  applied: "bg-blue-100 text-blue-700",
  recruiter_outreach: "bg-indigo-100 text-indigo-700",
  interview: "bg-amber-100 text-amber-700",
  oa: "bg-purple-100 text-purple-700",
  rejection: "bg-gray-100 text-gray-600",
  offer: "bg-green-100 text-green-700",
  other: "bg-gray-100 text-gray-600",
};

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const { id } = await params;

  const application = await prisma.application.findFirst({
    where: { id, userId: user.id },
    include: {
      emails: { orderBy: { internalDate: "desc" } },
      prep: true,
      questions: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!application) notFound();

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <AppHeader user={user} active="dashboard" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-12">
        <Link
          href="/"
          className="text-sm font-medium text-[#0071e3] transition hover:text-[#005bb5] focus:outline-none focus:underline"
        >
          ← Back to dashboard
        </Link>
        <div className="mb-10 mt-5 rounded-[28px] border border-black/[0.07] bg-white p-7 shadow-[0_18px_50px_rgba(0,0,0,0.05)] sm:p-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#1d1d1f]">
                {application.company}
              </h1>
              <p className="mt-2 text-lg text-[#6e6e73]">{application.role}</p>
            </div>
            <div className="flex items-center gap-3">
              <StatusSelect
                applicationId={application.id}
                currentStatus={application.status as ApplicationStatus}
              />
              <DeleteButton applicationId={application.id} />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#6e6e73]">
            {application.appliedDate && (
              <span>
                Applied:{" "}
                {application.appliedDate.toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
            <span>{application.emails.length} email{application.emails.length !== 1 ? "s" : ""}</span>
            {application.statusIsManual && (
              <span className="italic text-gray-400">(manually set)</span>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <section>
            <h2 className="mb-4 text-xl font-semibold tracking-[-0.03em] text-[#1d1d1f]">
              Email Timeline
            </h2>
            {application.emails.length === 0 ? (
              <p className="text-sm text-gray-500">No emails linked yet.</p>
            ) : (
              <div className="space-y-3">
                {application.emails.map((email) => (
                  <div
                    key={email.id}
                    className="rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_6px_18px_rgba(0,0,0,0.03)]"
                  >
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#1d1d1f]">
                          {email.subject}
                        </p>
                        <p className="mt-1 text-sm text-[#6e6e73]">
                          From: {email.fromAddress}
                        </p>
                      </div>
                      <div className="ml-3 flex shrink-0 items-center gap-2">
                        {email.emailType && (
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${EMAIL_TYPE_COLORS[email.emailType] ?? EMAIL_TYPE_COLORS.other}`}
                          >
                            {EMAIL_TYPE_LABELS[email.emailType] ?? email.emailType}
                          </span>
                        )}
                        <span className="text-xs text-gray-400">
                          {email.internalDate.toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                    </div>
                    {email.snippet && (
                      <p className="mt-3 line-clamp-2 text-sm leading-6 text-[#6e6e73]">
                        {email.snippet}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <CompanySnapshotSection
            applicationId={application.id}
            snapshot={parseJson(application.prep?.snapshotJson, CompanySnapshotSchema)}
          />

          <InterviewPrepSection
            applicationId={application.id}
            prep={parseJson(application.prep?.interviewPrepJson, InterviewPrepSchema)}
          />

          <BehavioralQuestionsSection
            applicationId={application.id}
            questions={application.questions.map((q) => ({
              id: q.id,
              question: q.question,
              rationale: q.rationale,
              userAnswer: q.userAnswer,
            }))}
          />
        </div>
      </main>
    </div>
  );
}

function parseJson<T>(
  json: string | null | undefined,
  schema: { safeParse: (data: unknown) => { success: boolean; data?: T } }
): T | null {
  if (!json) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(json));
    return parsed.success ? (parsed.data as T) : null;
  } catch {
    return null;
  }
}
