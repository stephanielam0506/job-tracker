import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { AccountSettings } from "@/components/account-settings";
import { getAccountData } from "@/lib/account/data";
import { getSessionUser, isDemoMode } from "@/lib/session";

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const accountData = await getAccountData(user.id);

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <AppHeader user={user} active="account" />
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-14">
        <p className="text-sm font-semibold tracking-tight text-[#0071e3]">Account</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em] text-[#1d1d1f] sm:text-5xl">Your career settings.</h1>
        <p className="mt-3 max-w-2xl text-[17px] leading-7 text-[#6e6e73]">Manage the information that helps you make a more intentional job search.</p>
        <div className="mt-9"><AccountSettings user={user} data={accountData} isDemo={isDemoMode} /></div>
      </main>
    </div>
  );
}
