import Link from "next/link";
import type { ApplicationStatus } from "@/lib/types";

interface ApplicationCardProps {
  id: string;
  company: string;
  role: string;
  status: ApplicationStatus;
  appliedDate: Date | null;
  lastEmailDate: Date | null;
  emailCount: number;
}

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  APPLIED: "bg-blue-50 text-blue-700 ring-blue-600/20",
  OA: "bg-violet-50 text-violet-700 ring-violet-600/20",
  INTERVIEW: "bg-amber-50 text-amber-700 ring-amber-600/20",
  OFFER: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  REJECTED: "bg-[#f5f5f7] text-[#6e6e73] ring-black/[0.08]",
};

const STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: "Applied",
  OA: "OA",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
};

export function ApplicationCard({
  id,
  company,
  role,
  status,
  appliedDate,
  emailCount,
}: ApplicationCardProps) {
  return (
    <Link
      href={`/applications/${id}`}
      className="block rounded-2xl border border-black/[0.08] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-black/[0.15] hover:shadow-[0_16px_36px_rgba(0,0,0,0.08)] focus:outline-none focus:ring-2 focus:ring-[#0071e3] focus:ring-offset-2"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[#1d1d1f]">{company}</h3>
          <p className="mt-1 truncate text-sm text-[#6e6e73]">{role}</p>
        </div>
        <span
          className={`ml-2 inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${STATUS_COLORS[status]}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </div>
      <div className="mt-5 flex items-center gap-3 text-xs font-medium text-[#86868b]">
        {appliedDate && (
          <span>
            Applied{" "}
            {appliedDate.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        )}
        <span>{emailCount} email{emailCount !== 1 ? "s" : ""}</span>
      </div>
    </Link>
  );
}
