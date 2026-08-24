import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { WeeklyCompass } from "@/components/weekly-compass";
import { getSessionUser } from "@/lib/session";
import { getWeeklyCompassData } from "@/lib/weekly-compass-data";

export default async function WeeklyCompassPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const weeklyCompass = await getWeeklyCompassData(user.id);

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <AppHeader user={user} active="compass" />

      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-14">
        <div className="mb-6">
          <Link
            href="/"
            className="text-sm font-medium text-[#0071e3] transition hover:text-[#005bb5] focus:outline-none focus:underline"
          >
            ← Back to application dashboard
          </Link>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] text-[#1d1d1f] sm:text-5xl">
            Weekly Compass
          </h1>
          <p className="mt-3 max-w-2xl text-[17px] leading-7 text-[#6e6e73]">
            Keep your search focused and balanced with one manageable next step.
          </p>
        </div>

        <WeeklyCompass data={weeklyCompass} />
      </main>
    </div>
  );
}
