import { JobSearchActivityType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  createCompassProgress,
  getHongKongTodayPeriod,
  getHongKongWeekPeriod,
  selectWeeklyCompassAnchor,
  WEEKLY_COMPASS_DEFAULT_TARGETS,
} from "@/lib/weekly-compass";

export async function getWeeklyCompassData(userId: string, now = new Date()) {
  const week = getHongKongWeekPeriod(now);
  const today = getHongKongTodayPeriod(now);

  const [plan, applications, activities, applicationsForLinking] = await Promise.all([
    prisma.weeklyPlan.findUnique({
      where: {
        userId_weekStart: {
          userId,
          weekStart: week.start,
        },
      },
    }),
    prisma.application.findMany({
      where: {
        userId,
        appliedDate: {
          gte: week.start,
          lt: week.end,
        },
      },
      select: {
        appliedDate: true,
      },
    }),
    prisma.jobSearchActivity.findMany({
      where: {
        userId,
        occurredAt: {
          gte: week.start,
          lt: week.end,
        },
      },
      include: {
        application: {
          select: {
            company: true,
            role: true,
          },
        },
      },
      orderBy: {
        occurredAt: "desc",
      },
    }),
    prisma.application.findMany({
      where: { userId },
      select: {
        id: true,
        company: true,
        role: true,
      },
      orderBy: { lastEmailDate: "desc" },
      take: 30,
    }),
  ]);

  const applicationTarget =
    plan?.applicationTarget ?? WEEKLY_COMPASS_DEFAULT_TARGETS.application;
  const connectionTarget =
    plan?.connectionTarget ?? WEEKLY_COMPASS_DEFAULT_TARGETS.connection;
  const learningTarget =
    plan?.learningTarget ?? WEEKLY_COMPASS_DEFAULT_TARGETS.learning;
  const connectionCount = activities.filter(
    (activity) => activity.type === JobSearchActivityType.CONNECT
  ).length;
  const learningCount = activities.filter(
    (activity) => activity.type === JobSearchActivityType.BUILD
  ).length;
  const movedForwardToday =
    applications.some(
      (application) =>
        application.appliedDate !== null &&
        application.appliedDate >= today.start &&
        application.appliedDate < today.end
    ) ||
    activities.some(
      (activity) =>
        activity.occurredAt >= today.start && activity.occurredAt < today.end
    );
  const progress = createCompassProgress({
    applications: applications.length,
    connections: connectionCount,
    learning: learningCount,
    applicationTarget,
    connectionTarget,
    learningTarget,
  });

  return {
    weekStart: week.start,
    focus: plan?.focus ?? "",
    targets: {
      application: applicationTarget,
      connection: connectionTarget,
      learning: learningTarget,
    },
    progress,
    anchor: selectWeeklyCompassAnchor(progress, movedForwardToday),
    activities,
    applicationsForLinking,
  };
}

export type WeeklyCompassData = Awaited<
  ReturnType<typeof getWeeklyCompassData>
>;
