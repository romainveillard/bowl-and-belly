import { Popover } from "radix-ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatAppDay } from "../../../lib/format.js";
import { useIsDesktop } from "../../../lib/useIsDesktop.js";
import { CalendarIcon } from "../../icons.js";
import { Sheet } from "../overlays/Sheet.js";
import { button } from "./button.js";
import { Calendar, type CalendarView } from "./Calendar.js";
import { FieldError } from "./Field.js";
import { selectPanel, selectTrigger } from "./Select.js";

interface DatePickerProps {
  id: string;
  label: string;
  /** "YYYY-MM-DD", or "" while none is chosen. */
  value: string;
  onChange: (day: string) => void;
  /** No day after it can be chosen. */
  today: string;
  /** What the calendar opens on while no day is chosen. */
  initialView?: CalendarView;
  error?: string | undefined;
  onBlur?: () => void;
}

/**
 * A date field that opens the calendar, in a sheet of its own on a phone,
 * applied on Done, and in a panel under the field on desktop, applied as a
 * day is chosen.
 */
export function DatePicker({
  id,
  label,
  value,
  onChange,
  today,
  initialView = "days",
  error,
  onBlur,
}: DatePickerProps) {
  const { t, i18n } = useTranslation();
  const isDesktop = useIsDesktop();
  const [open, setOpen] = useState(false);
  // The phone sheet's own copy, kept after it closes for its closing animation.
  const [draft, setDraft] = useState(value);
  const long = (day: string) =>
    formatAppDay(day, i18n.language, { day: "numeric", month: "long", year: "numeric" });
  const errorId = `${id}-error`;
  const calendarView = value === "" ? initialView : "days";

  const trigger = (
    <button
      type="button"
      id={id}
      // Read as "Birth date, 14 May 2022": the label alone would leave the date out.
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
              setDraft(value);
              setOpen(true);
            }
      }
      className={`${selectTrigger} data-invalid:border-[1.5px] data-invalid:border-danger data-invalid:ring-[3px] data-invalid:ring-danger-soft`}
    >
      <span
        id={`${id}-value`}
        className={`truncate ${value === "" ? "text-muted-foreground" : ""}`}
      >
        {value === "" ? t("date.choose") : long(value)}
      </span>
      <span aria-hidden="true" className="flex flex-none text-muted-foreground">
        <CalendarIcon size={20} />
      </span>
    </button>
  );

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label id={`${id}-label`} htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {isDesktop ? (
        <Popover.Root open={open} onOpenChange={setOpen}>
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              aria-label={label}
              className={`dialog-motion z-30 w-[340px] max-w-(--radix-popover-content-available-width) origin-(--radix-popover-content-transform-origin) p-3.5 ${selectPanel}`}
            >
              <Calendar
                value={value === "" ? null : value}
                today={today}
                initialView={calendarView}
                onChoose={(day) => {
                  onChange(day);
                  setOpen(false);
                }}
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
            title={label}
            {...(draft === "" ? {} : { subtitle: long(draft) })}
            footer={
              <button
                type="button"
                className={button.primaryLarge}
                onClick={() => {
                  if (draft !== "") {
                    onChange(draft);
                  }
                  setOpen(false);
                }}
              >
                {t("action.done")}
              </button>
            }
          >
            <Calendar
              value={draft === "" ? null : draft}
              today={today}
              initialView={calendarView}
              onChoose={setDraft}
            />
          </Sheet>
        </>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
