"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  addJobSearchActivityForUser,
  saveWeeklyPlanForUser,
} from "@/lib/weekly-compass-repository";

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

export async function saveWeeklyPlan(input: SaveWeeklyPlanInput) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  await saveWeeklyPlanForUser(prisma, user.id, input);

  revalidatePath("/");
}

export async function addJobSearchActivity(input: AddJobSearchActivityInput) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  await addJobSearchActivityForUser(prisma, user.id, input);

  revalidatePath("/");
}
