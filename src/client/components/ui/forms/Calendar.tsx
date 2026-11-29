import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { addDays, addMonths } from "../../../../shared/app-day.js";
import { formatAppDay } from "../../../lib/format.js";
import { BackIcon, ChevronRightIcon } from "../../icons.js";

const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
/** 0 for Monday, which starts the week in both languages. */
const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const A_MONDAY = "2026-11-02";
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** The weeks of a month as rows of seven, with null for the days of the months around it. */
function weeksOf(month: string): (string | null)[][] {
  const days: (string | null)[] = Array<null>(weekdayOf(month)).fill(null);
  for (let day = month; day < addMonths(month, 1); day = addDays(day, 1)) {
    days.push(day);
  }
  while (days.length % 7 !== 0) {
    days.push(null);
  }
  return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
}

interface CalendarProps {
  /** The chosen app day, "YYYY-MM-DD". */
  value: string;
  /** No day after it can be chosen. */
  today: string;
  onChoose: (day: string) => void;
  /** 40 px days, to sit beside the time on desktop, rather than 44 px. */
  compact?: boolean;
}

/**
 * A month of days to choose one from. One day is in the tab order and the
 * arrow keys move between days, across months too.
 */
export function Calendar({ value, today, onChoose, compact = false }: CalendarProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const [month, setMonth] = useState(() => monthOf(value));
  const [focused, setFocused] = useState(value);
  const movedByKey = useRef(false);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (movedByKey.current) {
      movedByKey.current = false;
      grid.current?.querySelector<HTMLElement>(`[data-day="${focused}"]`)?.focus();
    }
  }, [focused]);

  const inMonth = (day: string) => monthOf(day) === month;
  const tabbable = [focused, value, today].find(inMonth) ?? month;
  const lastMonth = month >= monthOf(today);

  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = STEPS[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const next = addDays(tabbable, step);
    const day = next > today ? today : next;
    movedByKey.current = true;
    setFocused(day);
    setMonth(monthOf(day));
  };

  const cell = compact ? "size-10" : "size-11";
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={t("date.previousMonth")}
          onClick={() => setMonth(addMonths(month, -1))}
          className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full"
        >
          <BackIcon />
        </button>
        <span aria-live="polite" className="text-[15px] font-semibold">
          {formatAppDay(month, locale, { month: "long", year: "numeric" })}
        </span>
        <button
          type="button"
          aria-label={t("date.nextMonth")}
          disabled={lastMonth}
          onClick={() => setMonth(addMonths(month, 1))}
          className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:text-outline"
        >
          <ChevronRightIcon />
        </button>
      </div>
      <div aria-hidden="true" className="flex justify-between">
        {Array.from({ length: 7 }, (_, index) => (
          <span
            key={index}
            className={`${compact ? "w-10" : "w-11"} text-center text-xs font-semibold text-muted-foreground`}
          >
            {formatAppDay(addDays(A_MONDAY, index), locale, { weekday: "narrow" })}
          </span>
        ))}
      </div>
      <div ref={grid} className="flex flex-col">
        {weeksOf(month).map((week) => (
          <div key={week.find(Boolean)} className="flex justify-between">
            {week.map((day, index) =>
              day === null ? (
                <span key={`blank-${index}`} className={cell} />
              ) : (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  onKeyDown={move}
                  tabIndex={day === tabbable ? 0 : -1}
                  disabled={day > today}
                  aria-pressed={day === value}
                  aria-current={day === today ? "date" : undefined}
                  aria-label={formatAppDay(day, locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                  onClick={() => {
                    setFocused(day);
                    onChoose(day);
                  }}
                  className={`${cell} flex flex-none cursor-pointer items-center justify-center rounded-full text-[15px] tabular-nums disabled:cursor-not-allowed disabled:text-outline aria-pressed:bg-primary aria-pressed:font-semibold aria-[current=date]:font-semibold ${day === value ? "" : "hover:enabled:bg-muted aria-[current=date]:inset-ring-[1.5px] aria-[current=date]:inset-ring-primary-strong"}`}
                >
                  {Number(day.slice(8))}
                </button>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
