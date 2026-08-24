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
        <div className="mb-6">
          {isDemoMode ? (
            <p className="text-xs text-gray-400">
              Demo mode: showing sample data. Configure Google OAuth in
              .env.local to sync your real Gmail (see README).
            </p>
          ) : (
            <SyncButton />
          )}
        </div>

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
