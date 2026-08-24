import { describe, expect, it } from "vitest";
import {
  createCompassProgress,
  getHongKongTodayPeriod,
  getHongKongWeekPeriod,
  selectWeeklyCompassAnchor,
  validateWeeklyTarget,
} from "@/lib/weekly-compass";

describe("Hong Kong weekly boundaries", () => {
  it("keeps Sunday 23:59 Hong Kong time in the previous Monday-to-Monday week", () => {
    const period = getHongKongWeekPeriod(new Date("2026-08-23T15:59:59.999Z"));

    expect(period.start.toISOString()).toBe("2026-08-16T16:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-08-23T16:00:00.000Z");
  });

  it("starts a new week at Monday 00:00 Hong Kong time", () => {
    const period = getHongKongWeekPeriod(new Date("2026-08-23T16:00:00.000Z"));

    expect(period.start.toISOString()).toBe("2026-08-23T16:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-08-30T16:00:00.000Z");
  });

  it("derives a Hong Kong-local today boundary instead of using server-local time", () => {
    const period = getHongKongTodayPeriod(new Date("2026-08-23T16:00:00.000Z"));

    expect(period.start.toISOString()).toBe("2026-08-23T16:00:00.000Z");
    expect(period.end.toISOString()).toBe("2026-08-24T16:00:00.000Z");
  });
});

describe("Weekly Compass anchor selection", () => {
  it("uses Apply first when equal incomplete ratios tie", () => {
    const progress = createCompassProgress({
      applications: 0,
      connections: 0,
      learning: 0,
      applicationTarget: 3,
      connectionTarget: 2,
      learningTarget: 2,
    });

    expect(selectWeeklyCompassAnchor(progress, false)).toEqual({
      state: "NEXT_ACTION",
      lane: "APPLY",
      message: "Choose one strong role and submit an application.",
    });
  });

  it("selects the least-complete lane before considering a later lane", () => {
    const progress = createCompassProgress({
      applications: 2,
      connections: 0,
      learning: 1,
      applicationTarget: 3,
      connectionTarget: 2,
      learningTarget: 2,
    });

    expect(selectWeeklyCompassAnchor(progress, false)).toEqual({
      state: "NEXT_ACTION",
      lane: "CONNECT",
      message: "Send one thoughtful outreach or follow-up.",
    });
  });

  it("excludes an intentionally inactive zero-target lane", () => {
    const progress = createCompassProgress({
      applications: 0,
      connections: 0,
      learning: 0,
      applicationTarget: 0,
      connectionTarget: 2,
      learningTarget: 2,
    });

    expect(selectWeeklyCompassAnchor(progress, false)).toMatchObject({
      state: "NEXT_ACTION",
      lane: "CONNECT",
    });
  });

  it("uses the supportive completion state after any meaningful action today", () => {
    const progress = createCompassProgress({
      applications: 0,
      connections: 0,
      learning: 0,
      applicationTarget: 3,
      connectionTarget: 2,
      learningTarget: 2,
    });

    expect(selectWeeklyCompassAnchor(progress, true)).toEqual({
      state: "MOVED_TODAY",
      message: "You moved forward today.",
    });
  });

  it("uses a gentle momentum message when all active targets are met", () => {
    const progress = createCompassProgress({
      applications: 3,
      connections: 2,
      learning: 2,
      applicationTarget: 3,
      connectionTarget: 2,
      learningTarget: 2,
    });

    expect(selectWeeklyCompassAnchor(progress, false)).toEqual({
      state: "MOMENTUM",
      message:
        "Your week has good momentum; choose the smallest useful next step.",
    });
  });
});

describe("Weekly Compass target validation", () => {
  it("accepts non-negative whole-number targets up to the documented cap", () => {
    expect(validateWeeklyTarget(0)).toBe(0);
    expect(validateWeeklyTarget(50)).toBe(50);
  });

  it("rejects unsafe target values", () => {
    expect(validateWeeklyTarget(-1)).toBeNull();
    expect(validateWeeklyTarget(1.5)).toBeNull();
    expect(validateWeeklyTarget(51)).toBeNull();
  });
});
