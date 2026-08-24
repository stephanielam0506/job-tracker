"use server";

import { JobSearchActivityType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  getHongKongWeekPeriod,
  validateWeeklyTarget,
  WEEKLY_COMPASS_MAX_FOCUS_LENGTH,
  WEEKLY_COMPASS_MAX_NOTE_LENGTH,
} from "@/lib/weekly-compass";

export interface SaveWeeklyPlanInput {
  focus: string;
  applicationTarget: number;
  connectionTarget: number;
  learningTarget: number;
}

export interface AddJobSearchActivityInput {
  type: "CONNECT" | "BUILD";
  note?: string;
  applicationId?: string;
}

function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== "string") {
    throw new Error(`${fieldName} must be text.`);
  }
  return value;
}

export async function saveWeeklyPlan(input: SaveWeeklyPlanInput) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const focus = requireString(input.focus, "Focus").trim();
  if (focus.length > WEEKLY_COMPASS_MAX_FOCUS_LENGTH) {
    throw new Error(
      `Focus must be ${WEEKLY_COMPASS_MAX_FOCUS_LENGTH} characters or fewer.`
    );
  }

  const applicationTarget = validateWeeklyTarget(input.applicationTarget);
  const connectionTarget = validateWeeklyTarget(input.connectionTarget);
  const learningTarget = validateWeeklyTarget(input.learningTarget);

  if (
    applicationTarget === null ||
    connectionTarget === null ||
    learningTarget === null
  ) {
    throw new Error("Targets must be whole numbers between 0 and 50.");
  }

  const weekStart = getHongKongWeekPeriod().start;

  await prisma.weeklyPlan.upsert({
    where: {
      userId_weekStart: {
        userId: user.id,
        weekStart,
      },
    },
    update: {
      focus,
      applicationTarget,
      connectionTarget,
      learningTarget,
    },
    create: {
      userId: user.id,
      weekStart,
      focus,
      applicationTarget,
      connectionTarget,
      learningTarget,
    },
  });

  revalidatePath("/");
}

export async function addJobSearchActivity(input: AddJobSearchActivityInput) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  if (input.type !== "CONNECT" && input.type !== "BUILD") {
    throw new Error("Activity type must be Connect or Build.");
  }

  const note = input.note ? requireString(input.note, "Activity note").trim() : "";
  if (note.length > WEEKLY_COMPASS_MAX_NOTE_LENGTH) {
    throw new Error(
      `Activity note must be ${WEEKLY_COMPASS_MAX_NOTE_LENGTH} characters or fewer.`
    );
  }

  const applicationId = input.applicationId?.trim() || undefined;
  if (applicationId) {
    const application = await prisma.application.findFirst({
      where: { id: applicationId, userId: user.id },
      select: { id: true },
    });

    if (!application) {
      throw new Error("Application not found.");
    }
  }

  await prisma.jobSearchActivity.create({
    data: {
      userId: user.id,
      type:
        input.type === "CONNECT"
          ? JobSearchActivityType.CONNECT
          : JobSearchActivityType.BUILD,
      note: note || null,
      applicationId,
    },
  });

  revalidatePath("/");
}
