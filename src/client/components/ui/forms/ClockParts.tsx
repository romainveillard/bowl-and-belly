import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { parseClock, stepHour, stepMinutes, timesOfDay, withPart } from "../../../lib/clock.js";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from "../../icons.js";
import { inputClass } from "./Field.js";
import { selectRow } from "./Select.js";

/**
 * A typed time, applied as soon as it reads as one. What isn't a time yet is
 * left as typed until the field is left, when it shows the time again.
 */
export function ClockInput({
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
        aria-label={t(part === "hour" ? "time.laterHour" : "time.laterMinutes")}
        onClick={() => step(1)}
        className={stepButton}
      >
        <ChevronUpIcon />
      </button>
      <label htmlFor={id} className="sr-only">
        {t(part === "hour" ? "time.hour" : "time.minutes")}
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
        aria-label={t(part === "hour" ? "time.earlierHour" : "time.earlierMinutes")}
        onClick={() => step(-1)}
        className={stepButton}
      >
        <ChevronDownIcon />
      </button>
    </div>
  );
}

/** Phone: the hour and the minutes on large steppers. */
export function ClockSteppers({ time, onTime }: { time: string; onTime: (time: string) => void }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <Stepper part="hour" time={time} onTime={onTime} />
      <span aria-hidden="true" className="font-display text-[40px] font-semibold">
        :
      </span>
      <Stepper part="minutes" time={time} onTime={onTime} />
    </div>
  );
}

/**
 * Desktop: the day's quarter-hours, five rows tall, opening on the chosen
 * time and following it as it is typed.
 */
export function TimeList({
  time,
  onChoose,
  isDisabled,
}: {
  time: string;
  onChoose: (time: string) => void;
  /** Times that can't be chosen, such as ones still to come today. */
  isDisabled?: (time: string) => boolean;
}) {
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = list.current;
    const chosen = container?.querySelector<HTMLElement>(`[data-time="${time}"]`);
    if (container && chosen) {
      container.scrollTop = chosen.offsetTop - (container.clientHeight - chosen.offsetHeight) / 2;
    }
  }, [time]);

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
    <div
      ref={list}
      role="listbox"
      aria-label={t("time.times")}
      className="relative flex max-h-[208px] flex-col gap-0.5 overflow-y-auto"
    >
      {timesOfDay(time).map((option) => {
        const selected = option === time;
        return (
          <button
            key={option}
            type="button"
            role="option"
            data-time={option}
            aria-selected={selected}
            // One time is in the tab order; the arrow keys lead through the rest.
            tabIndex={selected ? 0 : -1}
            onKeyDown={moveFocus}
            disabled={isDisabled?.(option) ?? false}
            onClick={() => onChoose(option)}
            className={`${selectRow} min-h-10 flex-none justify-between tabular-nums disabled:cursor-not-allowed disabled:text-outline ${selected ? "bg-accent-soft font-semibold" : "hover:enabled:bg-muted"}`}
          >
            {option}
            {selected && (
              <span aria-hidden="true" className="flex text-primary-strong">
                <CheckIcon size={16} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
