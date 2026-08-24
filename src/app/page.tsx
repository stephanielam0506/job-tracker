import { getSessionUser, isDemoMode } from "@/lib/session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SignOutButton } from "@/components/sign-out-button";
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
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-5">
            <h1 className="text-xl font-bold text-gray-900">Job Tracker</h1>
            <nav aria-label="Primary navigation" className="flex items-center gap-1 text-sm font-medium">
              <Link
                href="/"
                aria-current="page"
                className="rounded-md bg-gray-100 px-2.5 py-1.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Dashboard
              </Link>
              <Link
                href="/weekly-compass"
                className="rounded-md px-2.5 py-1.5 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Weekly Compass
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-4">
            {isDemoMode && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                Demo Mode
              </span>
            )}
            <span className="text-sm text-gray-600">{user.email}</span>
            {!isDemoMode && <SignOutButton />}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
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
