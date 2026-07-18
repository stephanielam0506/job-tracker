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
  APPLIED: "bg-blue-100 text-blue-800",
  OA: "bg-purple-100 text-purple-800",
  INTERVIEW: "bg-amber-100 text-amber-800",
  OFFER: "bg-green-100 text-green-800",
  REJECTED: "bg-gray-100 text-gray-600",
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
      className="block rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-gray-900">{company}</h3>
          <p className="mt-0.5 truncate text-sm text-gray-600">{role}</p>
        </div>
        <span
          className={`ml-2 inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status]}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3 text-xs text-gray-400">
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
