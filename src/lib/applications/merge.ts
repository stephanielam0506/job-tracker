import type { ExtractionResult } from "@/lib/llm/schemas";
import type { ApplicationStatus, EmailType } from "@/lib/types";
import { STATUS_PRECEDENCE, EMAIL_TYPE_TO_STATUS } from "@/lib/types";

export interface EmailWithExtraction {
  id: string;
  gmailId: string;
  internalDate: Date;
  extractionResult: ExtractionResult;
}

export interface ExistingApplication {
  id: string;
  companyNormalized: string;
  roleNormalized: string;
  status: ApplicationStatus;
  statusIsManual: boolean;
}

export interface MergeAction {
  type: "create" | "update";
  emailId: string;
  applicationId?: string;
  company: string;
  companyNormalized: string;
  role: string;
  roleNormalized: string;
  newStatus?: ApplicationStatus;
  emailDate: Date;
}

export function normalizeCompany(company: string): string {
  return company
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
    .replace(/\b(inc|llc|corp|co|ltd|limited|technologies|labs|group|holdings)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeRole(role: string): string {
  return role
    .toLowerCase()
    .replace(/\(remote\)/gi, "")
    .replace(/\(hybrid\)/gi, "")
    .replace(/-\s*(summer|fall|winter|spring)\s*\d{4}/gi, "")
    .replace(/\b(req|job)\s*#?\s*\w+/gi, "")
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function roleMatches(
  roleA: string,
  roleB: string
): boolean {
  if (roleA === roleB) return true;

  const tokensA = roleA.split(" ").filter(Boolean);
  const tokensB = roleB.split(" ").filter(Boolean);

  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const smaller = tokensA.length <= tokensB.length ? tokensA : tokensB;
  const larger = tokensA.length <= tokensB.length ? tokensB : tokensA;

  let matchCount = 0;
  for (const token of smaller) {
    if (larger.some((t) => t === token || sharesStem(t, token))) {
      matchCount++;
    }
  }

  return matchCount / smaller.length >= 0.7;
}

function sharesStem(a: string, b: string): boolean {
  const minLen = Math.min(a.length, b.length);
  if (minLen < 4) return false;
  const prefixLen = Math.min(minLen, Math.max(4, Math.floor(minLen * 0.75)));
  return a.slice(0, prefixLen) === b.slice(0, prefixLen);
}

export function computeMergeActions(
  emails: EmailWithExtraction[],
  existingApplications: ExistingApplication[]
): MergeAction[] {
  const actions: MergeAction[] = [];
  const workingApps = [...existingApplications];

  const sorted = [...emails].sort(
    (a, b) => a.internalDate.getTime() - b.internalDate.getTime()
  );

  for (const email of sorted) {
    const { extractionResult } = email;
    const compNorm = normalizeCompany(extractionResult.company);
    const role = extractionResult.role ?? "Unknown Role";
    const roleNorm = normalizeRole(role);
    const emailType = extractionResult.emailType as EmailType;
    const targetStatus = EMAIL_TYPE_TO_STATUS[emailType];

    let matchedApp = workingApps.find(
      (app) =>
        app.companyNormalized === compNorm &&
        app.roleNormalized === roleNorm
    );

    if (!matchedApp) {
      matchedApp = workingApps.find(
        (app) =>
          app.companyNormalized === compNorm &&
          roleMatches(app.roleNormalized, roleNorm)
      );
    }

    if (!matchedApp && extractionResult.role === null) {
      const sameCompanyApps = workingApps.filter(
        (app) => app.companyNormalized === compNorm
      );
      if (sameCompanyApps.length === 1) {
        matchedApp = sameCompanyApps[0];
      }
    }

    if (matchedApp) {
      let newStatus: ApplicationStatus | undefined;
      if (
        targetStatus &&
        !matchedApp.statusIsManual &&
        STATUS_PRECEDENCE[targetStatus] >
          STATUS_PRECEDENCE[matchedApp.status]
      ) {
        newStatus = targetStatus;
        matchedApp.status = targetStatus;
      }

      actions.push({
        type: "update",
        emailId: email.id,
        applicationId: matchedApp.id,
        company: extractionResult.company,
        companyNormalized: compNorm,
        role,
        roleNormalized: roleNorm,
        newStatus,
        emailDate: email.internalDate,
      });
    } else {
      const newAppId = `pending_${email.id}`;
      const initialStatus = targetStatus ?? "APPLIED";

      workingApps.push({
        id: newAppId,
        companyNormalized: compNorm,
        roleNormalized: roleNorm,
        status: initialStatus,
        statusIsManual: false,
      });

      actions.push({
        type: "create",
        emailId: email.id,
        applicationId: newAppId,
        company: extractionResult.company,
        companyNormalized: compNorm,
        role,
        roleNormalized: roleNorm,
        newStatus: initialStatus,
        emailDate: email.internalDate,
      });
    }
  }

  return actions;
}
