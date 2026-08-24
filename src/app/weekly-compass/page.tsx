import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { WeeklyCompass } from "@/components/weekly-compass";
import { isDemoMode, getSessionUser } from "@/lib/session";
import { getWeeklyCompassData } from "@/lib/weekly-compass-data";

export default async function WeeklyCompassPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const weeklyCompass = await getWeeklyCompassData(user.id);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="text-xl font-bold text-gray-900 transition hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Job Tracker
            </Link>
            <nav aria-label="Primary navigation" className="flex items-center gap-1 text-sm font-medium">
              <Link
                href="/"
                className="rounded-md px-2.5 py-1.5 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Dashboard
              </Link>
              <Link
                href="/weekly-compass"
                aria-current="page"
                className="rounded-md bg-blue-50 px-2.5 py-1.5 text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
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
          <Link
            href="/"
            className="text-sm font-medium text-blue-700 transition hover:text-blue-900 focus:outline-none focus:underline"
          >
            ← Back to application dashboard
          </Link>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-gray-900">
            Weekly Compass
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600">
            Keep your search focused and balanced with one manageable next step.
          </p>
        </div>

        <WeeklyCompass data={weeklyCompass} />
      </main>
    </div>
  );
}
