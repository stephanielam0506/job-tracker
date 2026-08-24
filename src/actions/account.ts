"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  type AccountPreferencesInput,
  validateAccountPreferences,
} from "@/lib/account/profile";

export async function saveAccountPreferences(input: AccountPreferencesInput) {
  const user = await getSessionUser();
  if (!user) throw new Error("Unauthorized");

  const preferences = validateAccountPreferences(input);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { name: preferences.displayName },
    }),
    prisma.userProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        headline: preferences.headline,
        preferredJobTitles: JSON.stringify(preferences.preferredJobTitles),
        preferredLocations: JSON.stringify(preferences.preferredLocations),
        preferredJobTypes: JSON.stringify(preferences.preferredJobTypes),
        workArrangement: preferences.workArrangement,
        minimumSalary: preferences.minimumSalary,
        searchNotes: preferences.searchNotes,
        receiveJobAlerts: preferences.receiveJobAlerts,
        receiveWeeklyReview: preferences.receiveWeeklyReview,
      },
      update: {
        headline: preferences.headline,
        preferredJobTitles: JSON.stringify(preferences.preferredJobTitles),
        preferredLocations: JSON.stringify(preferences.preferredLocations),
        preferredJobTypes: JSON.stringify(preferences.preferredJobTypes),
        workArrangement: preferences.workArrangement,
        minimumSalary: preferences.minimumSalary,
        searchNotes: preferences.searchNotes,
        receiveJobAlerts: preferences.receiveJobAlerts,
        receiveWeeklyReview: preferences.receiveWeeklyReview,
      },
    }),
  ]);

  revalidatePath("/account");
  revalidatePath("/jobs");
  return { success: true };
}
