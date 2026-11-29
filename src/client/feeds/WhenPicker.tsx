import { Popover } from "radix-ui";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DaySettings } from "../../shared/app-day.js";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, ClockIcon } from "../components/icons.js";
import { button } from "../components/ui/forms/button.js";
import { Calendar } from "../components/ui/forms/Calendar.js";
import { Chip } from "../components/ui/forms/Chip.js";
import { FieldError, inputClass } from "../components/ui/forms/Field.js";
import { selectPanel, selectRow, selectTrigger } from "../components/ui/forms/Select.js";
import { Sheet } from "../components/ui/overlays/Sheet.js";
import { formatAppDay } from "../lib/format.js";
import { useIsDesktop } from "../lib/useIsDesktop.js";
import {
  isFuture,
  minutesAgo,
  parseClock,
  sameWhen,
  stepHour,
  stepMinutes,
  timesOfDay,
  whenOf,
  withPart,
  yesterdayOf,
  type When,
} from "./when.js";

const QUICK_MINUTES = [15, 30, 60];

/** "Today, 20:30", "Yesterday, 20:30" or "Fri 27 Nov, 18:45". */
function useWhenLabel(today: string) {
  const { t, i18n } = useTranslation();
  const shortDay = (day: string) =>
    formatAppDay(day, i18n.language, {
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    });
  return {
    shortDay,
    labelOf: ({ day, time }: When) =>
      day === today
        ? t("logFeed.whenToday", { time })
        : day === yesterdayOf(today)
          ? t("logFeed.whenYesterday", { time })
          : t("logFeed.whenOn", { date: shortDay(day), time }),
  };
}

/**
 * A typed time, applied as soon as it reads as one. What isn't a time yet is
 * left as typed until the field is left, when it shows the time again.
 */
function ClockInput({
  id,
  time,
  onTime,
  onEnter,
  className = "",
}: {
  id: string;
  time: string;
  onTime: (time: string) => void;
  onEnter?: () => void;
  className?: string;
}) {
  const [text, setText] = useState<string | null>(null);
  return (
    <input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      value={text ?? time}
      onChange={(event) => {
        setText(event.target.value);
        const parsed = parseClock(event.target.value);
        if (parsed) {
          onTime(parsed);
        }
      }}
      onBlur={() => setText(null)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && onEnter) {
          event.preventDefault();
          onEnter();
        }
      }}
      className={`${inputClass} text-center ${className}`}
    />
  );
}

/** The hour or the minutes, large, with a button above to go later and one below to go earlier. */
function Stepper({
  part,
  time,
  onTime,
}: {
  part: "hour" | "minutes";
  time: string;
  onTime: (time: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const shown = part === "hour" ? time.slice(0, 2) : time.slice(3);
  const step = (direction: 1 | -1) => {
    setText(null);
    onTime(part === "hour" ? stepHour(time, direction) : stepMinutes(time, direction));
  };
  const stepButton =
    "flex h-11 w-[72px] cursor-pointer items-center justify-center rounded-[10px] bg-muted";

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-label={t(part === "hour" ? "logFeed.laterHour" : "logFeed.laterMinutes")}
        onClick={() => step(1)}
        className={stepButton}
      >
        <ChevronUpIcon />
      </button>
      <label htmlFor={id} className="sr-only">
        {t(part === "hour" ? "logFeed.hour" : "logFeed.minutes")}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        maxLength={2}
        value={text ?? shown}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setText(event.target.value);
          const next = withPart(time, part, event.target.value);
          if (next) {
            onTime(next);
          }
        }}
        onBlur={() => setText(null)}
        className="h-[72px] w-24 rounded-[14px] border-[1.5px] border-border bg-card text-center font-display text-[40px] font-semibold tabular-nums focus:border-primary-strong focus:outline-none"
      />
      <button
        type="button"
        aria-label={t(part === "hour" ? "logFeed.earlierHour" : "logFeed.earlierMinutes")}
        onClick={() => step(-1)}
        className={stepButton}
      >
        <ChevronDownIcon />
      </button>
    </div>
  );
}

interface PanelProps {
  value: When | null;
  onChange: (value: When | null) => void;
  today: string;
  settings: DaySettings;
  now: Date;
}

/** Desktop: the calendar beside the time, applied as they change. */
function WhenPanel({
  value,
  onChange,
  today,
  settings,
  onClose,
}: Omit<PanelProps, "now"> & { onClose: () => void }) {
  const { t } = useTranslation();
  const timeId = useId();
  // The panel mounts each time it opens.
  const [now] = useState(() => new Date());
  const shown = value ?? whenOf(now, settings);
  const list = useRef<HTMLDivElement>(null);

  // The list opens, and follows a typed time, with the chosen time in the middle.
  useLayoutEffect(() => {
    const container = list.current;
    const chosen = container?.querySelector<HTMLElement>(`[data-time="${shown.time}"]`);
    if (container && chosen) {
      container.scrollTop = chosen.offsetTop - (container.clientHeight - chosen.offsetHeight) / 2;
    }
  }, [shown.time]);

  const moveFocus = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined) {
      return;
    }
    event.preventDefault();
    const options = [
      ...(list.current?.querySelectorAll<HTMLButtonElement>("[role=option]:enabled") ?? []),
    ];
    options[options.indexOf(event.currentTarget) + step]?.focus();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_170px] gap-4">
      <Calendar
        compact
        value={shown.day}
        today={today}
        onChoose={(day) => onChange({ day, time: shown.time })}
      />
      <div className="flex flex-col gap-2 border-l border-border pl-4">
        <label htmlFor={timeId} className="text-sm font-semibold">
          {t("logFeed.time")}
        </label>
        <ClockInput
          id={timeId}
          time={shown.time}
          onTime={(time) => onChange({ day: shown.day, time })}
          onEnter={onClose}
        />
        <div
          ref={list}
          role="listbox"
          aria-label={t("logFeed.times")}
          className="relative flex max-h-[208px] flex-col gap-0.5 overflow-y-auto"
        >
          {timesOfDay(shown.time).map((time) => {
            const selected = time === shown.time;
            return (
              <button
                key={time}
                type="button"
                role="option"
                data-time={time}
                aria-selected={selected}
                // One time is in the tab order; the arrow keys lead through the rest.
                tabIndex={selected ? 0 : -1}
                onKeyDown={moveFocus}
                disabled={isFuture({ day: shown.day, time }, settings, now)}
                onClick={() => {
                  onChange({ day: shown.day, time });
                  onClose();
                }}
                className={`${selectRow} min-h-10 flex-none justify-between tabular-nums disabled:cursor-not-allowed disabled:text-outline ${selected ? "bg-accent-soft font-semibold" : "hover:enabled:bg-muted"}`}
              >
                {time}
                {selected && (
                  <span aria-hidden="true" className="flex text-primary-strong">
                    <CheckIcon size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={`${button.outline} h-10 text-sm`}
          onClick={() => {
            onChange(null);
            onClose();
          }}
        >
          {t("logFeed.now")}
        </button>
      </div>
    </div>
  );
}

/**
 * Phone: Today, Yesterday or an earlier day, then the time on large steppers
 * with a few times just gone; an earlier day swaps in a calendar and a plain
 * time field. Nothing applies until Done.
 */
function WhenChoices({
  value,
  onChange,
  today,
  settings,
  now,
  calendar,
  onCalendar,
}: PanelProps & { calendar: boolean; onCalendar: () => void }) {
  const { t } = useTranslation();
  const { shortDay } = useWhenLabel(today);
  const timeId = useId();
  const shown = value ?? whenOf(now, settings);
  const yesterday = yesterdayOf(today);
  const chooseDay = (day: string) => {
    if (day !== shown.day) {
      onChange({ day, time: shown.time });
    }
  };
  const chooseTime = (time: string) => onChange({ day: shown.day, time });

  return (
    <div className={`flex flex-col ${calendar ? "gap-3.5" : "gap-[18px]"}`}>
      <div className="flex flex-col gap-2">
        {!calendar && <span className="text-sm font-semibold">{t("logFeed.day")}</span>}
        <div role="group" aria-label={t("logFeed.day")} className="flex flex-wrap gap-2">
          <Chip pressed={shown.day === today} onClick={() => chooseDay(today)}>
            {t("feed.today")}
          </Chip>
          <Chip pressed={shown.day === yesterday} onClick={() => chooseDay(yesterday)}>
            {t("logFeed.yesterday")}
          </Chip>
          <Chip pressed={shown.day < yesterday} onClick={onCalendar}>
            {shown.day < yesterday ? shortDay(shown.day) : t("logFeed.earlier")}
          </Chip>
        </div>
      </div>
      {calendar ? (
        <>
          <Calendar value={shown.day} today={today} onChoose={chooseDay} />
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            <label htmlFor={timeId} className="text-sm font-semibold">
              {t("logFeed.time")}
            </label>
            <ClockInput id={timeId} time={shown.time} onTime={chooseTime} className="w-24" />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-semibold">{t("logFeed.time")}</span>
          <div className="flex items-center justify-center gap-3">
            <Stepper part="hour" time={shown.time} onTime={chooseTime} />
            <span aria-hidden="true" className="font-display text-[40px] font-semibold">
              :
            </span>
            <Stepper part="minutes" time={shown.time} onTime={chooseTime} />
          </div>
          <div role="group" aria-label={t("logFeed.quickTimes")} className="flex flex-wrap gap-2">
            <Chip pressed={value === null} onClick={() => onChange(null)}>
              {t("logFeed.now")}
            </Chip>
            {QUICK_MINUTES.map((minutes) => {
              const quick = minutesAgo(now, minutes, settings);
              return (
                <Chip
                  key={minutes}
                  pressed={sameWhen(value, quick)}
                  onClick={() => onChange(quick)}
                >
                  {minutes === 60
                    ? t("logFeed.hourAgo")
                    : t("logFeed.minutesAgo", { count: minutes })}
                </Chip>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface WhenPickerProps {
  id: string;
  /** Null is now, when the feed is saved. */
  value: When | null;
  onChange: (value: When | null) => void;
  today: string;
  settings: DaySettings;
  /** When the form opened, which an untouched field shows. */
  openedAt: Date;
  error?: string | undefined;
  onBlur?: () => void;
}

/**
 * When a feed was given: a field that opens a calendar and the time, in a
 * sheet of its own on a phone and in a panel under the field on desktop.
 */
export function WhenPicker({
  id,
  value,
  onChange,
  today,
  settings,
  openedAt,
  error,
  onBlur,
}: WhenPickerProps) {
  const { t } = useTranslation();
  const isDesktop = useIsDesktop();
  const { labelOf } = useWhenLabel(today);
  const [open, setOpen] = useState(false);
  // The phone sheet's own copy, kept after it closes for its closing animation.
  const [draft, setDraft] = useState<{ value: When | null; now: Date; calendar: boolean }>({
    value,
    now: openedAt,
    calendar: false,
  });
  const errorId = `${id}-error`;

  const trigger = (
    <button
      type="button"
      id={id}
      // Read as "When, Today, 20:30": the label alone would leave the value out.
      aria-labelledby={`${id}-label ${id}-value`}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      data-state={open ? "open" : "closed"}
      onBlur={onBlur}
      onClick={
        isDesktop
          ? undefined
          : () => {
              setDraft({
                value,
                now: new Date(),
                calendar: value !== null && value.day < yesterdayOf(today),
              });
              setOpen(true);
            }
      }
      className={`${selectTrigger} data-invalid:border-[1.5px] data-invalid:border-danger data-invalid:ring-[3px] data-invalid:ring-danger-soft`}
    >
      <span id={`${id}-value`} className="truncate">
        {labelOf(value ?? whenOf(openedAt, settings))}
      </span>
      <span aria-hidden="true" className="flex flex-none text-muted-foreground">
        <ClockIcon size={20} />
      </span>
    </button>
  );

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label id={`${id}-label`} htmlFor={id} className="text-sm font-semibold">
        {t("logFeed.when")}
      </label>
      {isDesktop ? (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={6}
              aria-label={t("logFeed.chooseWhen")}
              className={`dialog-motion z-30 w-[min(560px,var(--radix-popover-content-available-width))] origin-(--radix-popover-content-transform-origin) p-3.5 ${selectPanel}`}
            >
              <WhenPanel
                value={value}
                onChange={onChange}
                today={today}
                settings={settings}
                onClose={() => setOpen(false)}
              />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      ) : (
        <>
          {trigger}
          <Sheet
            open={open}
            onOpenChange={setOpen}
            tall={draft.calendar}
            title={t("logFeed.whenTitle")}
            subtitle={labelOf(draft.value ?? whenOf(draft.now, settings))}
            footer={
              <button
                type="button"
                className={button.primaryLarge}
                onClick={() => {
                  onChange(draft.value);
                  setOpen(false);
                }}
              >
                {t("logFeed.done")}
              </button>
            }
          >
            <WhenChoices
              value={draft.value}
              onChange={(next) => setDraft((current) => ({ ...current, value: next }))}
              today={today}
              settings={settings}
              now={draft.now}
              calendar={draft.calendar}
              onCalendar={() => setDraft((current) => ({ ...current, calendar: true }))}
            />
          </Sheet>
        </>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
