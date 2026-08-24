import { getSessionUser, isDemoMode } from "@/lib/session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/app-header";
import { SyncButton } from "@/components/sync-button";
import { ApplicationCard } from "@/components/application-card";
import { WeeklyCompass } from "@/components/weekly-compass";
import { getWeeklyCompassData } from "@/lib/weekly-compass-data";
import type { ApplicationStatus } from "@/lib/types";

const STATUS_ORDER: ApplicationStatus[] = [
  "INTERVIEW",
  "OA",
  "APPLIED",
  "OFFER",
  "REJECTED",
];

const GROUP_LABELS: Record<ApplicationStatus, string> = {
  INTERVIEW: "Interviewing",
  OA: "Online Assessment",
  APPLIED: "Applied",
  OFFER: "Offers",
  REJECTED: "Rejected",
};

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const [applications, weeklyCompass] = await Promise.all([
    prisma.application.findMany({
      where: { userId: user.id },
      include: { _count: { select: { emails: true } } },
      orderBy: { lastEmailDate: "desc" },
    }),
    getWeeklyCompassData(user.id),
  ]);

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <AppHeader user={user} active="dashboard" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-12">
        <section className="mb-8 grid gap-5 rounded-[28px] border border-black/[0.07] bg-[radial-gradient(circle_at_top_left,_rgba(0,113,227,0.14),_transparent_38%),linear-gradient(135deg,_#ffffff,_#f5f8ff)] px-6 py-7 shadow-[0_14px_42px_rgba(0,0,0,0.04)] sm:grid-cols-[1fr_auto] sm:items-end sm:px-8">
          <div>
            <p className="text-sm font-semibold tracking-tight text-[#0071e3]">Your workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-[#1d1d1f] sm:text-4xl">Good to see you{user.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1>
            <p className="mt-2 max-w-xl text-[15px] leading-7 text-[#6e6e73]">Keep your applications, meaningful moments, and next opportunities in a single, considered view.</p>
          </div>
          <div className="sm:text-right">
            {isDemoMode ? (
              <p className="max-w-xs text-xs leading-5 text-[#86868b]">Demo mode is showing sample information. Add Google OAuth in <code className="rounded bg-white px-1 py-0.5">.env.local</code> to connect your Gmail.</p>
            ) : (
              <SyncButton />
            )}
          </div>
        </section>

        <WeeklyCompass data={weeklyCompass} />

        {applications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              Welcome, {user.name?.split(" ")[0]}!
            </h2>
            <p className="mt-2 max-w-sm text-sm text-gray-600">
              Sync your Gmail to automatically find job applications and build
              your interview prep dashboard.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {STATUS_ORDER.map((status) => {
              const apps = applications.filter(
                (a) => a.status === status
              );
              if (apps.length === 0) return null;

              return (
                <section key={status}>
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-gray-500">
                    {GROUP_LABELS[status]} ({apps.length})
                  </h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {apps.map((app) => (
                      <ApplicationCard
                        key={app.id}
                        id={app.id}
                        company={app.company}
                        role={app.role}
                        status={app.status as ApplicationStatus}
                        appliedDate={app.appliedDate}
                        lastEmailDate={app.lastEmailDate}
                        emailCount={app._count.emails}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
