import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { JobDiscovery } from "@/components/job-discovery";
import { getJobDiscoveryData } from "@/lib/jobs/data";
import { getSessionUser } from "@/lib/session";

export default async function JobsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const discoveryData = await getJobDiscoveryData(user.id);

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <AppHeader user={user} active="jobs" />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-14">
        <p className="text-sm font-semibold tracking-tight text-[#0071e3]">Discovery</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em] text-[#1d1d1f] sm:text-5xl">Jobs worth your attention.</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-7 text-[#6e6e73]">Import and organize roles you have chosen to review, then connect a confirmed application to the tracker.</p>
        <div className="mt-9"><JobDiscovery data={discoveryData} /></div>
      </main>
    </div>
  );
}
