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
