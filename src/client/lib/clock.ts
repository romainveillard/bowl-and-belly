const DAY_MINUTES = 24 * 60;
const pad = (value: number) => String(value).padStart(2, "0");
const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const minutesOf = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

/**
 * A typed time as "HH:MM", or null: "18:45", "18.45", "18h45", "1845" and
 * "945" are read, and a lone hour such as "9" is on the hour.
 */
export function parseClock(text: string): string | null {
  const match = /^(\d{1,2})(?:[:.hH]?(\d{2}))?$/.exec(text.trim());
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  return hours < 24 && minutes < 60 ? clock(hours * 60 + minutes) : null;
}

/** An hour later or earlier, going round the clock without changing day. */
export function stepHour(time: string, step: 1 | -1): string {
  const minutes = minutesOf(time);
  return clock((minutes + step * 60 + DAY_MINUTES) % DAY_MINUTES);
}

/**
 * To the next or previous multiple of five minutes, so 18:32 goes to 18:35 or
 * 18:30, going round the hour without changing it.
 */
export function stepMinutes(time: string, step: 1 | -1): string {
  const total = minutesOf(time);
  const hour = Math.floor(total / 60) * 60;
  const minutes = total % 60;
  const next = step > 0 ? Math.floor(minutes / 5) * 5 + 5 : Math.ceil(minutes / 5) * 5 - 5;
  return clock(hour + ((next + 60) % 60));
}

/** Changes the hour or the minutes from what was typed, or null if it is not one. */
export function withPart(time: string, part: "hour" | "minutes", text: string): string | null {
  if (!/^\d{1,2}$/.test(text.trim())) {
    return null;
  }
  const value = Number(text);
  const total = minutesOf(time);
  if (part === "hour") {
    return value < 24 ? clock(value * 60 + (total % 60)) : null;
  }
  return value < 60 ? clock(Math.floor(total / 60) * 60 + value) : null;
}

const QUARTER_HOURS = Array.from({ length: DAY_MINUTES / 15 }, (_, index) => clock(index * 15));

/** Every quarter-hour of the day, with `time` in its place when it falls between two. */
export function timesOfDay(time: string): string[] {
  return QUARTER_HOURS.includes(time)
    ? QUARTER_HOURS
    : [...QUARTER_HOURS, time].toSorted((a, b) => a.localeCompare(b));
}
