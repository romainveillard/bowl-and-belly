import {
  addDays,
  appDayOf,
  calendarDateOf,
  instantAt,
  type DaySettings,
} from "../../shared/app-day.js";
import { formatTime } from "../lib/format.js";

/** A feed's time as the picker holds it: an app day and a clock time, "HH:MM". */
export interface When {
  day: string;
  time: string;
}

const DAY_MINUTES = 24 * 60;
const pad = (value: number) => String(value).padStart(2, "0");
const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const minutesOf = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

export function whenOf(instant: Date, settings: DaySettings): When {
  return {
    day: appDayOf(instant, settings),
    time: formatTime(instant, settings.timeZone, "en-GB"),
  };
}

/** The calendar date and clock time the API takes. */
export function sentWhen(when: When, settings: DaySettings): { date: string; time: string } {
  return { date: calendarDateOf(when.day, when.time, settings.dayStartsAt), time: when.time };
}

export function isFuture(when: When, settings: DaySettings, now: Date): boolean {
  const { date, time } = sentWhen(when, settings);
  return instantAt(date, time, settings.timeZone) > now;
}

export const sameWhen = (a: When | null, b: When | null) =>
  a?.day === b?.day && a?.time === b?.time;

/** `minutes` before `now`, which may be on the day before. */
export const minutesAgo = (now: Date, minutes: number, settings: DaySettings) =>
  whenOf(new Date(now.getTime() - minutes * 60_000), settings);

export const yesterdayOf = (today: string) => addDays(today, -1);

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

/**
 * Five quarter-hours to pick from: three before the one `time` falls in and
 * one after, kept within the day.
 */
export function nearbyTimes(time: string): string[] {
  const quarter = Math.floor(minutesOf(time) / 15) * 15;
  const start = Math.min(Math.max(quarter - 45, 0), DAY_MINUTES - 5 * 15);
  return Array.from({ length: 5 }, (_, index) => clock(start + index * 15));
}
