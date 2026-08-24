import { redirect } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { AuthorizedSourceImport } from "@/components/authorized-source-import";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export default async function JobSourcesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/signin");

  const recentRuns = await prisma.searchRun.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    take: 8,
    include: { searchProfile: { select: { company: true, boardToken: true } } },
  });

  return <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]"><AppHeader user={user} active="sources" /><main className="mx-auto max-w-6xl px-5 py-10 sm:px-7 sm:py-14"><p className="text-sm font-semibold tracking-tight text-[#0071e3]">Source-compliant discovery</p><h1 className="mt-2 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Find roles from the right sources.</h1><p className="mt-3 max-w-2xl text-[17px] leading-7 text-[#6e6e73]">Use public employer feeds where the provider documents programmatic job retrieval. Review and apply on the employer’s official page.</p><div className="mt-9"><AuthorizedSourceImport /></div>

<section className="mt-8 grid gap-5 lg:grid-cols-3"><PolicyCard title="Implemented: Greenhouse" tone="safe" text="The documented public Job Board API supplies an employer’s public postings. This workspace imports listings only and links back to the official application." /><PolicyCard title="Implemented: Lever" tone="safe" text="The documented public Postings API supplies published employer openings. This workspace imports listings only and keeps the hosted application link." /><PolicyCard title="Manual only: JobsDB & CTgoodjobs" tone="caution" text="Their published terms restrict automated collection or copying without consent. Use the existing user-file import or add an original job link manually." /></section>

<section className="mt-8 rounded-[28px] border border-black/[0.07] bg-white p-6 shadow-[0_12px_32px_rgba(0,0,0,0.04)] sm:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-semibold text-[#1d1d1f]">Recent source runs</p><p className="mt-1 text-sm text-[#6e6e73]">Every public-feed request is retained with its counts and outcome.</p></div><Link href="/data-models" className="rounded-full bg-[#f5f5f7] px-4 py-2 text-sm font-semibold text-[#424245] transition hover:bg-[#e8e8ed]">Inspect data models</Link></div>{recentRuns.length === 0 ? <p className="mt-6 rounded-2xl bg-[#fbfbfd] p-5 text-sm leading-6 text-[#6e6e73]">No public-feed imports yet. Add an employer board token above to create your first recorded run.</p> : <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-b border-black/[0.07] text-xs uppercase tracking-[0.08em] text-[#86868b]"><tr><th className="px-3 py-3 font-medium">Source</th><th className="px-3 py-3 font-medium">Employer</th><th className="px-3 py-3 font-medium">Result</th><th className="px-3 py-3 font-medium">New</th><th className="px-3 py-3 font-medium">When</th></tr></thead><tbody>{recentRuns.map((run) => <tr key={run.id} className="border-b border-black/[0.05] last:border-0"><td className="px-3 py-4 font-medium text-[#1d1d1f]">{run.source === "GREENHOUSE" ? "Greenhouse" : "Lever"}</td><td className="px-3 py-4 text-[#6e6e73]">{run.searchProfile?.company || run.searchProfile?.boardToken || "—"}</td><td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${run.status === "SUCCESS" ? "bg-[#eefbf3] text-[#137333]" : "bg-[#fff1f0] text-[#b42318]"}`}>{run.status === "SUCCESS" ? `${run.valid}/${run.received} valid` : "Failed"}</span></td><td className="px-3 py-4 text-[#424245]">{run.newListings} listings · {run.newSnapshots} snapshots</td><td className="px-3 py-4 text-[#6e6e73]">{run.startedAt.toLocaleString()}</td></tr>)}</tbody></table></div>}</section>

<p className="mt-7 text-xs leading-5 text-[#86868b]">Research and implementation boundary: see <a className="font-semibold text-[#0071e3] hover:underline" href="https://hk.jobsdb.com/terms" target="_blank" rel="noreferrer">JobsDB terms</a>, <a className="font-semibold text-[#0071e3] hover:underline" href="https://www.ctgoodjobs.hk/terms-conditions" target="_blank" rel="noreferrer">CTgoodjobs terms</a>, <a className="font-semibold text-[#0071e3] hover:underline" href="https://support.greenhouse.io/hc/en-us/articles/10568627186203-Greenhouse-API-overview" target="_blank" rel="noreferrer">Greenhouse API</a>, and <a className="font-semibold text-[#0071e3] hover:underline" href="https://github.com/lever/postings-api" target="_blank" rel="noreferrer">Lever Postings API</a>.</p></main></div>;
}

function PolicyCard({ title, text, tone }: { title: string; text: string; tone: "safe" | "caution" }) { const classes = tone === "safe" ? "border-[#137333]/15 bg-[#f4fcf7]" : "border-[#b26a00]/15 bg-[#fffaf0]"; return <article className={`rounded-[24px] border p-5 ${classes}`}><h2 className="text-sm font-semibold text-[#1d1d1f]">{title}</h2><p className="mt-2 text-sm leading-6 text-[#6e6e73]">{text}</p></article>; }
