import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SignOutButton } from "@/components/sign-out-button";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/signin");

  const applicationCount = await prisma.application.count({
    where: { userId: session.user.id },
  });

  const syncState = await prisma.syncState.findUnique({
    where: { userId: session.user.id },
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
        {applicationCount === 0 && !syncState ? (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-white p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              Welcome, {session.user.name?.split(" ")[0]}!
            </h2>
            <p className="mt-2 max-w-sm text-sm text-gray-600">
              Sync your Gmail to automatically find job applications and build
              your interview prep dashboard.
            </p>
            <p className="mt-4 text-xs text-gray-400">
              Sync button coming in the next milestone.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border bg-white p-6">
            <p className="text-sm text-gray-600">
              {applicationCount} application{applicationCount !== 1 ? "s" : ""}{" "}
              tracked.
            </p>
            <p className="mt-2 text-xs text-gray-400">
              Dashboard cards coming in Milestone 4.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
