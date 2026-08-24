import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { addJobSearchActivityForUser, saveWeeklyPlanForUser } from "@/lib/weekly-compass-repository";
import { getWeeklyCompassDataForDb } from "@/lib/weekly-compass-data";

const projectRoot = path.resolve(__dirname, "..");
const testDirectory = mkdtempSync(path.join(os.tmpdir(), "job-tracker-weekly-"));
const databasePath = path.join(testDirectory, "weekly-compass.db");
const databaseUrl = `file:${databasePath}`;
let db: PrismaClient;

const CURRENT_NOW = new Date("2026-08-26T04:00:00.000Z"); // Tuesday noon in Hong Kong
const PREVIOUS_WEEK = new Date("2026-08-12T04:00:00.000Z");

beforeAll(async () => {
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    cwd: projectRoot,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
  db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  await db.$connect();
});

afterAll(async () => {
  await db.$disconnect();
  rmSync(testDirectory, { recursive: true, force: true });
});

beforeEach(async () => {
  await db.jobSearchActivity.deleteMany();
  await db.weeklyPlan.deleteMany();
  await db.application.deleteMany();
  await db.user.deleteMany();
});

async function createUser(email: string) {
  return db.user.create({ data: { email, name: email.split("@")[0] } });
}

async function createApplication(userId: string, appliedDate: Date) {
  return db.application.create({
    data: {
      userId,
      company: "Example Company",
      companyNormalized: "example company",
      role: "Software Engineer",
      roleNormalized: "software engineer",
      appliedDate,
      lastEmailDate: appliedDate,
    },
  });
}

describe("Weekly Compass SQLite persistence", () => {
  it("keeps weekly plans user-scoped", async () => {
    const userA = await createUser("a@example.test");
    const userB = await createUser("b@example.test");

    await saveWeeklyPlanForUser(db, userA.id, { focus: "A focus", applicationTarget: 4, connectionTarget: 1, learningTarget: 2 }, CURRENT_NOW);
    await saveWeeklyPlanForUser(db, userB.id, { focus: "B focus", applicationTarget: 2, connectionTarget: 3, learningTarget: 1 }, CURRENT_NOW);

    const [summaryA, summaryB] = await Promise.all([
      getWeeklyCompassDataForDb(db, userA.id, CURRENT_NOW),
      getWeeklyCompassDataForDb(db, userB.id, CURRENT_NOW),
    ]);

    expect(summaryA.focus).toBe("A focus");
    expect(summaryB.focus).toBe("B focus");
    expect(await db.weeklyPlan.count({ where: { userId: userA.id } })).toBe(1);
    expect(await db.weeklyPlan.count({ where: { userId: userB.id } })).toBe(1);
  });

  it("rejects a cross-user application link and never stores the activity", async () => {
    const userA = await createUser("a@example.test");
    const userB = await createUser("b@example.test");
    const userBApplication = await createApplication(userB.id, CURRENT_NOW);

    await expect(addJobSearchActivityForUser(db, userA.id, {
      type: "CONNECT",
      applicationId: userBApplication.id,
    }, CURRENT_NOW)).rejects.toThrow("Application not found.");

    expect(await db.jobSearchActivity.count({ where: { userId: userA.id } })).toBe(0);
  });

  it("retains a previous-week plan when the current plan is saved", async () => {
    const user = await createUser("user@example.test");

    await saveWeeklyPlanForUser(db, user.id, { focus: "Earlier week", applicationTarget: 1, connectionTarget: 1, learningTarget: 1 }, PREVIOUS_WEEK);
    await saveWeeklyPlanForUser(db, user.id, { focus: "Current week", applicationTarget: 3, connectionTarget: 2, learningTarget: 2 }, CURRENT_NOW);

    const plans = await db.weeklyPlan.findMany({ where: { userId: user.id }, orderBy: { weekStart: "asc" } });
    expect(plans).toHaveLength(2);
    expect(plans.map((plan) => plan.focus)).toEqual(["Earlier week", "Current week"]);
  });

  it("counts only current-week records and marks today as moved forward", async () => {
    const user = await createUser("user@example.test");
    await createApplication(user.id, CURRENT_NOW);
    await createApplication(user.id, PREVIOUS_WEEK);
    await addJobSearchActivityForUser(db, user.id, { type: "CONNECT", note: "Current outreach" }, CURRENT_NOW);
    await addJobSearchActivityForUser(db, user.id, { type: "BUILD", note: "Earlier practice" }, PREVIOUS_WEEK);

    const summary = await getWeeklyCompassDataForDb(db, user.id, CURRENT_NOW);
    const progress = Object.fromEntries(summary.progress.map((lane) => [lane.lane, lane.completed]));

    expect(progress).toEqual({ APPLY: 1, CONNECT: 1, BUILD: 0 });
    expect(summary.activities).toHaveLength(1);
    expect(summary.anchor.state).toBe("MOVED_TODAY");
  });
});
