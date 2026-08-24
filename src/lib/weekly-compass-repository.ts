import { JobSearchActivityType, PrismaClient } from "@prisma/client";
import {
  getHongKongWeekPeriod,
  validateWeeklyTarget,
  WEEKLY_COMPASS_MAX_FOCUS_LENGTH,
  WEEKLY_COMPASS_MAX_NOTE_LENGTH,
} from "@/lib/weekly-compass";
import type {
  AddJobSearchActivityInput,
  SaveWeeklyPlanInput,
} from "@/actions/weekly-compass";

function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== "string") throw new Error(`${fieldName} must be text.`);
  return value;
}

export async function saveWeeklyPlanForUser(
  db: PrismaClient,
  userId: string,
  input: SaveWeeklyPlanInput,
  now = new Date()
) {
  const focus = requireString(input.focus, "Focus").trim();
  if (focus.length > WEEKLY_COMPASS_MAX_FOCUS_LENGTH) {
    throw new Error(`Focus must be ${WEEKLY_COMPASS_MAX_FOCUS_LENGTH} characters or fewer.`);
  }

  const applicationTarget = validateWeeklyTarget(input.applicationTarget);
  const connectionTarget = validateWeeklyTarget(input.connectionTarget);
  const learningTarget = validateWeeklyTarget(input.learningTarget);
  if (applicationTarget === null || connectionTarget === null || learningTarget === null) {
    throw new Error("Targets must be whole numbers between 0 and 50.");
  }

  const weekStart = getHongKongWeekPeriod(now).start;
  return db.weeklyPlan.upsert({
    where: { userId_weekStart: { userId, weekStart } },
    update: { focus, applicationTarget, connectionTarget, learningTarget },
    create: { userId, weekStart, focus, applicationTarget, connectionTarget, learningTarget },
  });
}

export async function addJobSearchActivityForUser(
  db: PrismaClient,
  userId: string,
  input: AddJobSearchActivityInput,
  occurredAt = new Date()
) {
  if (input.type !== "CONNECT" && input.type !== "BUILD") {
    throw new Error("Activity type must be Connect or Build.");
  }

  const note = input.note ? requireString(input.note, "Activity note").trim() : "";
  if (note.length > WEEKLY_COMPASS_MAX_NOTE_LENGTH) {
    throw new Error(`Activity note must be ${WEEKLY_COMPASS_MAX_NOTE_LENGTH} characters or fewer.`);
  }

  const applicationId = input.applicationId?.trim() || undefined;
  if (applicationId) {
    const application = await db.application.findFirst({
      where: { id: applicationId, userId },
      select: { id: true },
    });
    if (!application) throw new Error("Application not found.");
  }

  return db.jobSearchActivity.create({
    data: {
      userId,
      type: input.type === "CONNECT" ? JobSearchActivityType.CONNECT : JobSearchActivityType.BUILD,
      note: note || null,
      applicationId,
      occurredAt,
    },
  });
}
