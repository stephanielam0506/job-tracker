import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SignOutButton } from "@/components/sign-out-button";
import { SyncButton } from "@/components/sync-button";
import { ApplicationCard } from "@/components/application-card";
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
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const applications = await prisma.application.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { emails: true } } },
    orderBy: { lastEmailDate: "desc" },
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <h1 className="text-xl font-bold text-gray-900">Job Tracker</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{session.user.email}</span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6">
          <SyncButton />
        </div>

        {applications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              Welcome, {session.user.name?.split(" ")[0]}!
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
