import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { isDemoMode, type SessionUser } from "@/lib/session";

type AppSection = "dashboard" | "compass" | "jobs" | "sources" | "data" | "account";

const navigation: Array<{ key: AppSection; href: string; label: string }> = [
  { key: "dashboard", href: "/", label: "Dashboard" },
  { key: "compass", href: "/weekly-compass", label: "Weekly Compass" },
  { key: "jobs", href: "/jobs", label: "Discover Jobs" },
  { key: "sources", href: "/sources", label: "Job Sources" },
  { key: "data", href: "/data-models", label: "Data Models" },
  { key: "account", href: "/account", label: "Account" },
];

export function AppHeader({ user, active }: { user: SessionUser; active: AppSection }) {
  return (
    <header className="sticky top-0 z-20 border-b border-black/[0.07] bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-4">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#1d1d1f] text-xs font-semibold tracking-[-0.03em] text-white">JT</span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">Job Tracker</span>
          </Link>
          <nav aria-label="Primary navigation" className="flex min-w-0 items-center gap-1 overflow-x-auto rounded-full bg-[#f5f5f7] p-1 text-sm">
            {navigation.map((item) => {
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2 ${
                    isActive
                      ? "bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.12)]"
                      : "text-[#6e6e73] hover:text-[#1d1d1f]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {isDemoMode && <span className="rounded-full bg-[#fff8e1] px-2.5 py-1 text-xs font-medium text-[#8a5700]">Demo</span>}
          <Link href="/account" className="hidden max-w-44 truncate text-sm text-[#6e6e73] transition hover:text-[#1d1d1f] focus:outline-none focus:underline sm:inline">{user.email || "Account"}</Link>
          {!isDemoMode && <SignOutButton />}
        </div>
      </div>
    </header>
  );
}
