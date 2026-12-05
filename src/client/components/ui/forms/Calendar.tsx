import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { addDays, addMonths } from "../../../../shared/app-day.js";
import { formatAppDay } from "../../../lib/format.js";
import { BackIcon, ChevronDownIcon, ChevronRightIcon } from "../../icons.js";

export type CalendarView = "days" | "months" | "years";

const monthOf = (day: string) => `${day.slice(0, 7)}-01`;
const yearOf = (day: string) => Number(day.slice(0, 4));
/** 0 for Monday, which starts the week in English, French and Italian. */
const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const A_MONDAY = "2026-11-02";
const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const PAGE_YEARS = 12;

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

/** Twelve years ending a whole number of pages before this year's, so this year ends the last page. */
function yearPage(year: number, thisYear: number): number[] {
  const end = thisYear - Math.floor((thisYear - year) / PAGE_YEARS) * PAGE_YEARS;
  return Array.from({ length: PAGE_YEARS }, (_, index) => end - PAGE_YEARS + 1 + index);
}

const arrow =
  "flex size-11 flex-none cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:text-outline";
const choice =
  "flex h-11 cursor-pointer items-center justify-center rounded-full text-[15px] tabular-nums disabled:cursor-not-allowed disabled:text-outline aria-pressed:bg-primary aria-pressed:font-semibold aria-[current=true]:font-semibold";
const current =
  "hover:enabled:bg-muted aria-[current=true]:inset-ring-[1.5px] aria-[current=true]:inset-ring-primary-strong";

interface CalendarProps {
  /** The chosen day, "YYYY-MM-DD", or null when none is yet. */
  value: string | null;
  /** No day after it can be chosen. */
  today: string;
  onChoose: (day: string) => void;
  /** 40 px days, to sit beside the time on desktop, rather than 44 px. */
  compact?: boolean;
  /** Years for a date likely long past, such as a birth date not yet given. */
  initialView?: CalendarView;
}

/**
 * A month of days to choose one from. One day is in the tab order and the
 * arrow keys move between days, across months too. The month's title opens
 * the years, then the chosen year's months, to get far back quickly.
 */
export function Calendar({
  value,
  today,
  onChoose,
  compact = false,
  initialView = "days",
}: CalendarProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const [view, setView] = useState<CalendarView>(initialView);
  const [month, setMonth] = useState(() => monthOf(value ?? today));
  const [focused, setFocused] = useState(value ?? today);
  // Focus follows a key press within the days, or a change of view from a choice that unmounts.
  const moved = useRef(false);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (moved.current) {
      moved.current = false;
      grid.current?.querySelector<HTMLElement>("[data-shown], [tabindex='0']")?.focus();
    }
  });

  const thisYear = yearOf(today);
  const shownYear = yearOf(month);
  const inMonth = (day: string | null): day is string => day !== null && monthOf(day) === month;
  const tabbable = [focused, value, today].find(inMonth) ?? month;

  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = STEPS[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const next = addDays(tabbable, step);
    const day = next > today ? today : next;
    moved.current = true;
    setFocused(day);
    setMonth(monthOf(day));
  };
  const showView = (next: CalendarView) => {
    moved.current = true;
    setView(next);
  };

  const monthTitle = formatAppDay(month, locale, { month: "long", year: "numeric" });
  const years = yearPage(shownYear, thisYear);
  const header = {
    days: {
      title: monthTitle,
      opens: { view: "years", label: t("date.chooseMonth", { month: monthTitle }) },
      earlier: t("date.previousMonth"),
      later: t("date.nextMonth"),
      monthsBy: 1,
      last: month >= monthOf(today),
    },
    months: {
      title: String(shownYear),
      opens: { view: "years", label: t("date.chooseYear", { year: shownYear }) },
      earlier: t("date.previousYear"),
      later: t("date.nextYear"),
      monthsBy: 12,
      last: shownYear >= thisYear,
    },
    years: {
      title: `${years[0]}–${years.at(-1)}`,
      opens: null,
      earlier: t("date.previousYears"),
      later: t("date.nextYears"),
      monthsBy: 12 * PAGE_YEARS,
      last: (years.at(-1) ?? thisYear) >= thisYear,
    },
  }[view];
  const shift = (direction: 1 | -1) => {
    const next = addMonths(month, direction * header.monthsBy);
    setMonth(next > monthOf(today) ? monthOf(today) : next);
  };

  const cell = compact ? "size-10" : "size-11";
  let body: ReactNode;
  if (view === "years") {
    body = years.map((year) => (
      <button
        key={year}
        type="button"
        data-shown={year === shownYear || undefined}
        disabled={year > thisYear}
        aria-pressed={value !== null && yearOf(value) === year}
        aria-current={year === thisYear}
        onClick={() => {
          const start = `${year}-${month.slice(5)}`;
          setMonth(start > monthOf(today) ? monthOf(today) : start);
          showView("months");
        }}
        className={`${choice} ${current}`}
      >
        {year}
      </button>
    ));
  } else if (view === "months") {
    body = Array.from({ length: 12 }, (_, index) => {
      const start = `${shownYear}-${String(index + 1).padStart(2, "0")}-01`;
      return (
        <button
          key={start}
          type="button"
          data-shown={start === month || undefined}
          disabled={start > today}
          aria-pressed={value !== null && monthOf(value) === start}
          aria-current={start === monthOf(today)}
          aria-label={formatAppDay(start, locale, { month: "long", year: "numeric" })}
          onClick={() => {
            setMonth(start);
            showView("days");
          }}
          className={`${choice} ${current}`}
        >
          {formatAppDay(start, locale, { month: "short" })}
        </button>
      );
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={header.earlier}
          onClick={() => shift(-1)}
          className={arrow}
        >
          <BackIcon />
        </button>
        {header.opens ? (
          <button
            type="button"
            aria-label={header.opens.label}
            onClick={() => showView("years")}
            className="flex h-11 cursor-pointer items-center gap-1 rounded-full px-3 text-[15px] font-semibold hover:bg-muted"
          >
            <span aria-live="polite">{header.title}</span>
            <span aria-hidden="true" className="flex text-muted-foreground">
              <ChevronDownIcon size={18} />
            </span>
          </button>
        ) : (
          <span aria-live="polite" className="text-[15px] font-semibold tabular-nums">
            {header.title}
          </span>
        )}
        <button
          type="button"
          aria-label={header.later}
          disabled={header.last}
          onClick={() => shift(1)}
          className={arrow}
        >
          <ChevronRightIcon />
        </button>
      </div>
      {view === "days" ? (
        <>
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
                      tabIndex={day === tabbable ? 0 : -1}
                      onKeyDown={move}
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
        </>
      ) : (
        <div ref={grid} className="grid grid-cols-3 gap-x-2 gap-y-1.5 py-1">
          {body}
        </div>
      )}
    </div>
  );
}
