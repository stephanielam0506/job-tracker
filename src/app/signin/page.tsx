import { auth, signIn } from "@/lib/auth";
import { isDemoMode } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function SignInPage() {
  if (isDemoMode) redirect("/");
  const session = await auth();
  if (session) redirect("/");

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      <header className="border-b border-black/[0.07] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-5 py-4 sm:px-7">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#1d1d1f] text-xs font-semibold tracking-[-0.03em] text-white">JT</span>
          <span className="text-[15px] font-semibold tracking-[-0.02em]">Job Tracker</span>
        </div>
      </header>

      <main className="mx-auto grid min-h-[calc(100vh-65px)] max-w-6xl items-center gap-10 px-5 py-14 sm:px-7 lg:grid-cols-[1.15fr_0.85fr]">
        <section>
          <p className="text-sm font-semibold tracking-tight text-[#0071e3]">A more considered job search</p>
          <h1 className="mt-3 max-w-2xl text-5xl font-semibold tracking-[-0.06em] text-[#1d1d1f] sm:text-6xl">Everything you need. Nothing you don’t.</h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-[#6e6e73]">Bring together your applications, weekly focus, discovery shortlist, and interview preparation in one calm place.</p>
          <div className="mt-9 grid max-w-xl gap-3 sm:grid-cols-3">
            <Feature label="Track" detail="Applications and updates" />
            <Feature label="Focus" detail="A calmer weekly rhythm" />
            <Feature label="Prepare" detail="Notes when they matter" />
          </div>
        </section>

        <section className="rounded-[32px] border border-black/[0.07] bg-white p-7 shadow-[0_24px_70px_rgba(0,0,0,0.08)] sm:p-9">
          <p className="text-sm font-semibold text-[#1d1d1f]">Welcome back</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-[-0.04em] text-[#1d1d1f]">Start with your inbox.</h2>
          <p className="mt-3 text-sm leading-6 text-[#6e6e73]">Connect Gmail to organize application emails, then use the rest of the workspace at your own pace.</p>

          <form className="mt-7" action={async () => { "use server"; await signIn("google", { redirectTo: "/" }); }}>
            <button type="submit" className="flex w-full items-center justify-center gap-3 rounded-full border border-black/[0.13] bg-white px-4 py-3.5 text-sm font-semibold text-[#1d1d1f] shadow-[0_2px_6px_rgba(0,0,0,0.05)] transition hover:bg-[#f5f5f7] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">
              <GoogleMark />
              Continue with Google
            </button>
          </form>
          <div className="mt-6 border-t border-black/[0.06] pt-5">
            <p className="text-xs leading-5 text-[#86868b]">We request read-only Gmail access to find job-search messages. The app never sends email on your behalf.</p>
          </div>
        </section>
      </main>
    </div>
  );
}

function Feature({ label, detail }: { label: string; detail: string }) {
  return <div className="rounded-2xl border border-white/80 bg-white/70 p-4 shadow-[0_8px_24px_rgba(0,0,0,0.035)]"><p className="text-sm font-semibold text-[#1d1d1f]">{label}</p><p className="mt-1 text-xs leading-5 text-[#6e6e73]">{detail}</p></div>;
}

function GoogleMark() {
  return <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>;
}
