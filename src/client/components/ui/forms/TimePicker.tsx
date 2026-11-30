import { Popover } from "radix-ui";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsDesktop } from "../../../lib/useIsDesktop.js";
import { ClockIcon } from "../../icons.js";
import { Sheet } from "../overlays/Sheet.js";
import { button } from "./button.js";
import { ClockInput, ClockSteppers, TimeList } from "./ClockParts.js";
import { describedBy, FieldError } from "./Field.js";
import { selectPanel, selectTrigger } from "./Select.js";

interface TimePickerProps {
  id: string;
  label: string;
  /** "HH:MM". */
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
  /** Times that can't be chosen from the list, such as ones still to come today. */
  isDisabled?: (time: string) => boolean;
  hint?: string | undefined;
  error?: string | undefined;
  onBlur?: () => void;
}

/**
 * A time field that opens the time controls: the large steppers in a sheet
 * of its own on a phone, applied on Done, and the time with the day's
 * quarter-hours in a panel under the field on desktop, applied as chosen.
 */
export function TimePicker({
  id,
  label,
  value,
  onChange,
  disabled = false,
  isDisabled,
  hint,
  error,
  onBlur,
}: TimePickerProps) {
  const { t } = useTranslation();
  const isDesktop = useIsDesktop();
  const timeId = useId();
  const [open, setOpen] = useState(false);
  // The time being chosen, kept after the sheet closes for its closing
  // animation. Only a finished choice reaches onChange, which may save at once.
  const [draft, setDraft] = useState(value);
  const close = (time: string) => {
    if (time !== value) {
      onChange(time);
    }
    setOpen(false);
  };
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const showHint = Boolean(hint) && !error;

  const trigger = (
    <button
      type="button"
      id={id}
      disabled={disabled}
      // Read as "Day starts at, 03:00": the label alone would leave the time out.
      aria-labelledby={`${id}-label ${id}-value`}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-invalid={error ? true : undefined}
      aria-describedby={describedBy(error && errorId, showHint && hintId)}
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
      <span id={`${id}-value`} className="truncate tabular-nums">
        {value}
      </span>
      <span aria-hidden="true" className="flex flex-none text-muted-foreground">
        <ClockIcon size={20} />
      </span>
    </button>
  );

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label id={`${id}-label`} htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {isDesktop ? (
        <Popover.Root
          open={open}
          onOpenChange={(next) => {
            if (next) {
              setDraft(value);
              setOpen(true);
            } else {
              close(draft);
            }
          }}
        >
          <Popover.Trigger asChild>{trigger}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              aria-label={label}
              className={`dialog-motion z-30 flex w-[200px] origin-(--radix-popover-content-transform-origin) flex-col gap-2 p-3.5 ${selectPanel}`}
            >
              <label htmlFor={timeId} className="sr-only">
                {label}
              </label>
              <ClockInput id={timeId} time={draft} onTime={setDraft} onEnter={() => close(draft)} />
              <TimeList time={draft} {...(isDisabled ? { isDisabled } : {})} onChoose={close} />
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
            subtitle={draft}
            footer={
              <button type="button" className={button.primaryLarge} onClick={() => close(draft)}>
                {t("action.done")}
              </button>
            }
          >
            <ClockSteppers time={draft} onTime={setDraft} />
          </Sheet>
        </>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
      {showHint && (
        <span id={hintId} className="text-[13px] text-muted-foreground">
          {hint}
        </span>
      )}
    </div>
  );
}
