import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const HONG_KONG_TIME_ZONE = "Asia/Hong_Kong";

export const WEEKLY_COMPASS_DEFAULT_TARGETS = {
  application: 3,
  connection: 2,
  learning: 2,
} as const;

export const WEEKLY_COMPASS_MAX_TARGET = 50;
export const WEEKLY_COMPASS_MAX_FOCUS_LENGTH = 240;
export const WEEKLY_COMPASS_MAX_NOTE_LENGTH = 500;

export type CompassLane = "APPLY" | "CONNECT" | "BUILD";

export interface CompassProgress {
  lane: CompassLane;
  label: "Apply" | "Connect" | "Build";
  completed: number;
  target: number;
}

export type WeeklyCompassAnchor =
  | {
      state: "MOVED_TODAY";
      message: "You moved forward today.";
    }
  | {
      state: "NEXT_ACTION";
      lane: CompassLane;
      message: string;
    }
  | {
      state: "MOMENTUM";
      message: "Your week has good momentum; choose the smallest useful next step.";
    };

function calendarDateAsUtc(dateKey: string): Date {
  return new Date(`${dateKey}T00:00:00.000Z`);
}

function toDateKey(date: Date): string {
  return formatInTimeZone(date, HONG_KONG_TIME_ZONE, "yyyy-MM-dd");
}

function addCalendarDays(dateKey: string, amount: number): string {
  const date = calendarDateAsUtc(dateKey);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function startOfHongKongDay(dateKey: string): Date {
  return fromZonedTime(`${dateKey}T00:00:00`, HONG_KONG_TIME_ZONE);
}

export interface HongKongPeriod {
  start: Date;
  end: Date;
}

export function getHongKongWeekPeriod(now = new Date()): HongKongPeriod {
  const todayKey = toDateKey(now);
  const dayOfWeek = calendarDateAsUtc(todayKey).getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const weekStartKey = addCalendarDays(todayKey, -daysSinceMonday);

  return {
    start: startOfHongKongDay(weekStartKey),
    end: startOfHongKongDay(addCalendarDays(weekStartKey, 7)),
  };
}

export function getHongKongTodayPeriod(now = new Date()): HongKongPeriod {
  const todayKey = toDateKey(now);

  return {
    start: startOfHongKongDay(todayKey),
    end: startOfHongKongDay(addCalendarDays(todayKey, 1)),
  };
}

export function isWithinPeriod(date: Date, period: HongKongPeriod): boolean {
  return date >= period.start && date < period.end;
}

export function createCompassProgress(input: {
  applications: number;
  connections: number;
  learning: number;
  applicationTarget: number;
  connectionTarget: number;
  learningTarget: number;
}): CompassProgress[] {
  return [
    {
      lane: "APPLY",
      label: "Apply",
      completed: input.applications,
      target: input.applicationTarget,
    },
    {
      lane: "CONNECT",
      label: "Connect",
      completed: input.connections,
      target: input.connectionTarget,
    },
    {
      lane: "BUILD",
      label: "Build",
      completed: input.learning,
      target: input.learningTarget,
    },
  ];
}

const ANCHOR_MESSAGES: Record<CompassLane, string> = {
  APPLY: "Choose one strong role and submit an application.",
  CONNECT: "Send one thoughtful outreach or follow-up.",
  BUILD: "Spend a focused block on interview practice, your portfolio, or a skill.",
};

export function selectWeeklyCompassAnchor(
  progress: CompassProgress[],
  movedForwardToday: boolean
): WeeklyCompassAnchor {
  if (movedForwardToday) {
    return { state: "MOVED_TODAY", message: "You moved forward today." };
  }

  const incomplete = progress.filter(
    (lane) => lane.target > 0 && lane.completed < lane.target
  );

  if (incomplete.length === 0) {
    return {
      state: "MOMENTUM",
      message:
        "Your week has good momentum; choose the smallest useful next step.",
    };
  }

  const leastComplete = incomplete.reduce((selected, candidate) => {
    const selectedRatio = selected.completed / selected.target;
    const candidateRatio = candidate.completed / candidate.target;

    // A strict comparison preserves the documented source order for ties:
    // Apply, Connect, then Build.
    return candidateRatio < selectedRatio ? candidate : selected;
  });

  return {
    state: "NEXT_ACTION",
    lane: leastComplete.lane,
    message: ANCHOR_MESSAGES[leastComplete.lane],
  };
}

export function validateWeeklyTarget(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 0 || value > WEEKLY_COMPASS_MAX_TARGET) return null;
  return value;
}
