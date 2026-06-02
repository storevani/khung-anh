export const DAYS_OF_WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export const SCHEDULE_ACTIONS = ["PLAY_ALBUM", "SLEEP"] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];
export type ScheduleAction = (typeof SCHEDULE_ACTIONS)[number];

interface ScheduleLike {
  id: string;
  startTime: string;
  endTime: string;
  daysOfWeek: string;
}

export interface ScheduleInput {
  name: string;
  startTime: string;
  endTime: string;
  albumId: string | null;
  action: ScheduleAction;
  enabled: boolean;
  daysOfWeek: DayOfWeek[];
}

export function isValidTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

export function parseDaysOfWeek(value: string): DayOfWeek[] {
  try {
    const days = JSON.parse(value);
    return Array.isArray(days)
      ? days.filter((day): day is DayOfWeek => DAYS_OF_WEEK.includes(day))
      : [];
  } catch {
    return [];
  }
}

export function validateScheduleInput(body: Record<string, unknown>): ScheduleInput | string {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const startTime = body.startTime;
  const endTime = body.endTime;
  const action = body.action;
  const enabled = body.enabled === undefined ? true : body.enabled;
  const albumId = typeof body.albumId === "string" && body.albumId ? body.albumId : null;
  const days = Array.isArray(body.daysOfWeek) ? body.daysOfWeek : [];
  const daysOfWeek = days.filter((day): day is DayOfWeek =>
    typeof day === "string" && DAYS_OF_WEEK.includes(day as DayOfWeek)
  );

  if (!name) return "Name is required";
  if (!isValidTime(startTime) || !isValidTime(endTime)) return "Time must use HH:mm format";
  if (startTime === endTime) return "Start time and end time must be different";
  if (!SCHEDULE_ACTIONS.includes(action as ScheduleAction)) return "Invalid action";
  if (typeof enabled !== "boolean") return "Invalid enabled value";
  if (daysOfWeek.length === 0 || daysOfWeek.length !== days.length) return "Select valid days of week";
  if (action === "PLAY_ALBUM" && !albumId) return "Album is required for PLAY_ALBUM";

  return { name, startTime, endTime, albumId, action: action as ScheduleAction, enabled, daysOfWeek };
}

function getLocalClock(now: Date, timeZone: string): { dayIndex: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const weekday = parts.find((part) => part.type === "weekday")?.value.toLowerCase().slice(0, 3);
  const hour = Number(parts.find((part) => part.type === "hour")?.value || 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value || 0);
  return { dayIndex: DAYS_OF_WEEK.indexOf(weekday as DayOfWeek), minute: hour * 60 + minute };
}

function scheduleSegments(schedule: ScheduleLike): Array<{ dayIndex: number; start: number; end: number }> {
  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);
  return parseDaysOfWeek(schedule.daysOfWeek).flatMap((day) => {
    const dayIndex = DAYS_OF_WEEK.indexOf(day);
    return start < end
      ? [{ dayIndex, start, end }]
      : [
          { dayIndex, start, end: 24 * 60 },
          { dayIndex: (dayIndex + 1) % 7, start: 0, end },
        ];
  });
}

export function findMatchingSchedule<T extends ScheduleLike>(
  schedules: T[],
  now: Date = new Date(),
  timeZone: string = process.env.TZ || "Asia/Ho_Chi_Minh"
): T | null {
  const clock = getLocalClock(now, timeZone);
  return schedules.find((schedule) =>
    scheduleSegments(schedule).some((segment) =>
      segment.dayIndex === clock.dayIndex && clock.minute >= segment.start && clock.minute < segment.end
    )
  ) || null;
}

export function hasScheduleOverlap(
  schedules: ScheduleLike[],
  candidate: ScheduleLike,
  ignoredId?: string
): boolean {
  const candidateSegments = scheduleSegments(candidate);
  return schedules.some((schedule) => {
    if (schedule.id === ignoredId) return false;
    return scheduleSegments(schedule).some((segment) =>
      candidateSegments.some((candidateSegment) =>
        segment.dayIndex === candidateSegment.dayIndex &&
        candidateSegment.start < segment.end &&
        segment.start < candidateSegment.end
      )
    );
  });
}
