import { useState } from "react";
import { useTranslation } from "react-i18next";
import { appDayOf, instantAt, type DaySettings } from "../../shared/app-day.js";
import { levelAfter } from "../../shared/water.js";
import { InfoIcon } from "../components/icons.js";
import { SummaryRow } from "../components/ui/feedback/SummaryRow.js";
import { ErrorSummary } from "../components/ui/forms/ErrorSummary.js";
import { Field } from "../components/ui/forms/Field.js";
import { Segmented } from "../components/ui/forms/Segmented.js";
import { Sheet } from "../components/ui/overlays/Sheet.js";
import { SheetActions } from "../components/ui/overlays/SheetActions.js";
import { sentWhen, type When } from "../feeds/when.js";
import { WhenPicker } from "../feeds/WhenPicker.js";
import { formatAppDay, formatTime } from "../lib/format.js";
import { useFormErrors } from "../lib/useFormErrors.js";
import { useIsDesktop } from "../lib/useIsDesktop.js";
import {
  CHECK_FIELD_ORDER,
  checkBowlProblems,
  drunkSince,
  readCheckBowl,
  unmeasuredDays,
  type CheckFieldName,
} from "./checkBowl.js";
import { daysAgo, useLogWaterCheck, type WaterCheck } from "./water.js";

const SUBTITLES = {
  filled: {
    today: "water.check.subtitleToday",
    yesterday: "water.check.subtitleYesterday",
    earlier: "water.check.subtitle",
  },
  checked: {
    today: "water.check.checkedToday",
    yesterday: "water.check.checkedYesterday",
    earlier: "water.check.checked",
  },
  fresh: {
    today: "water.check.lastCheckedToday",
    yesterday: "water.check.lastCheckedYesterday",
    earlier: "water.check.lastChecked",
  },
} as const;

const linkButton = "hit-area font-semibold text-wet-foreground underline underline-offset-2";

interface CheckBowlSheetProps {
  petId: number;
  /** None yet makes this the first fill. */
  lastCheck: WaterCheck | null;
  /** Offered again as the refill amount. */
  lastRefilledToMl: number | null;
  evaporationMlPerDay: number;
  settings: DaySettings;
  onClose: () => void;
}

export function CheckBowlSheet({
  petId,
  lastCheck,
  lastRefilledToMl,
  evaporationMlPerDay,
  settings,
  onClose,
}: CheckBowlSheetProps) {
  const { t, i18n } = useTranslation();
  const isDesktop = useIsDesktop();
  const save = useLogWaterCheck(petId);
  const [openedAt] = useState(() => new Date());
  const today = appDayOf(openedAt, settings);

  const previous = lastCheck
    ? { ...lastCheck, checkedAt: new Date(lastCheck.checkedAt) }
    : undefined;

  // A time is still to come or not as of when it was chosen.
  const [when, setWhen] = useState<{ value: When; chosenAt: Date } | null>(null);
  const [left, setLeft] = useState("");
  const [refilled, setRefilled] = useState(true);
  const [refill, setRefill] = useState(lastRefilledToMl === null ? "" : String(lastRefilledToMl));
  const [fresh, setFresh] = useState(false);

  const sent = when && sentWhen(when.value, settings);
  const at = sent ? instantAt(sent.date, sent.time, settings.timeZone) : openedAt;
  const values = readCheckBowl({ left, refilled, refill, fresh }, previous);
  const problems = checkBowlProblems(values, previous, at, when?.chosenAt ?? openedAt);
  const errors = useFormErrors(problems, CHECK_FIELD_ORDER, "water-check");

  const dayAndTime = (instant: Date) => ({
    date: formatAppDay(appDayOf(instant, settings), i18n.language, {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
    time: formatTime(instant, settings.timeZone, i18n.language),
  });
  const errorFor = (field: CheckFieldName) => {
    const problem = errors.problemOf(field);
    if (!problem) {
      return undefined;
    }
    return t(`water.check.errors.${problem}`, {
      ...(previous ? dayAndTime(previous.checkedAt) : {}),
      ml: previous ? levelAfter(previous) : 0,
    });
  };

  const submit = () => {
    if (errors.reject()) {
      return;
    }
    save.mutate(
      { ...sent, leftMl: values.leftMl, refilledToMl: values.refilledToMl },
      { onSuccess: onClose },
    );
  };

  const drunk =
    previous && values.measured && drunkSince(previous, values.leftMl, at, evaporationMlPerDay);
  const gapDays = previous && !values.measured ? unmeasuredDays(previous, at) : null;
  // The same offer sits under the error it answers and at the foot of the form, never both.
  const aboveLevel = values.measured && errors.problemOf("left") === "aboveLevel";
  const startFresh = (
    <button type="button" className={linkButton} onClick={() => setFresh(true)}>
      {t(aboveLevel ? "water.check.freshStartAfterError" : "water.check.freshStart")}
    </button>
  );
  const drunkDetail = () => {
    if (!drunk) {
      return null;
    }
    const amounts = { ml: drunk.perDayMl ?? 0, evaporated: drunk.evaporatedMl };
    if (drunk.perDayMl === null) {
      return drunk.evaporatedMl > 0 ? t("water.check.evaporationOnly", amounts) : null;
    }
    return t(drunk.evaporatedMl > 0 ? "water.check.perDay" : "water.check.perDayOnly", amounts);
  };

  const whenField = (
    <WhenPicker
      id={errors.idOf("when")}
      value={when?.value ?? null}
      onChange={(value) => setWhen(value && { value, chosenAt: new Date() })}
      today={today}
      settings={settings}
      openedAt={openedAt}
      error={errorFor("when")}
      onBlur={errors.recheck("when")}
    />
  );
  const leftField = values.measured && (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Field
        id={errors.idOf("left")}
        label={t("water.check.left")}
        inputMode="numeric"
        suffix={t("common.ml")}
        value={left}
        onChange={setLeft}
        onBlur={errors.recheck("left")}
        error={errorFor("left")}
      />
      {aboveLevel && (
        <p className="text-[13px] leading-[18px] text-muted-foreground">
          {t("water.check.freshAfterError")} {startFresh}.
        </p>
      )}
    </div>
  );
  const refillField = values.refilling && (
    <Field
      id={errors.idOf("refill")}
      label={t(values.measured ? "water.check.refilledTo" : "water.check.filledTo")}
      inputMode="numeric"
      suffix={t("common.ml")}
      value={refill}
      onChange={setRefill}
      onBlur={errors.recheck("refill")}
      error={errorFor("refill")}
    />
  );

  // A fill has one amount, which takes the place of what was left.
  const amountField = values.measured ? leftField : refillField;

  // The last check, since its level is what the next reading starts from: a
  // refill says when the bowl was filled, a bowl left as it was says what it held.
  const lastDaysAgo = previous ? daysAgo(appDayOf(previous.checkedAt, settings), today) : 0;
  const ago = lastDaysAgo === 0 ? "today" : lastDaysAgo === 1 ? "yesterday" : "earlier";
  const subtitleKey =
    SUBTITLES[fresh ? "fresh" : previous?.refilledToMl == null ? "checked" : "filled"][ago];
  // A problem shown for a field says nothing once the field has gone: what was
  // left on a fill that measures nothing, the refill on a bowl left as it is.
  const shownProblems = errors.shown.filter((problem) => {
    const field = fieldOf(problem);
    return (values.measured || field !== "left") && (values.refilling || field !== "refill");
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t(
        fresh
          ? "water.check.freshTitle"
          : previous
            ? "water.check.title"
            : "water.check.firstTitle",
      )}
      {...(previous
        ? {
            subtitle: t(subtitleKey, {
              ...dayAndTime(previous.checkedAt),
              days: lastDaysAgo,
              ml: levelAfter(previous),
            }),
          }
        : {})}
      footer={
        <SheetActions
          saveLabel={t(fresh ? "water.check.saveFresh" : "water.check.save")}
          pending={save.isPending}
          onSave={submit}
          onCancel={onClose}
        />
      }
    >
      <div className="flex flex-col gap-3.5 pt-2 desktop:pt-0">
        <ErrorSummary
          inSheet
          names={[...new Set(shownProblems.map((problem) => fieldOf(problem)))].map((field) =>
            t(`water.check.errorNames.${field}`),
          )}
        />
        <div className="grid items-start gap-3.5 desktop:grid-cols-2 desktop:gap-3">
          {/* Desktop puts the amount first, beside When; the reading order follows. */}
          {isDesktop ? amountField : whenField}
          {isDesktop ? whenField : amountField}
        </div>
        {values.measured && (
          <div className="grid items-start gap-3.5 desktop:grid-cols-2 desktop:gap-3">
            <Segmented
              label={t("water.check.toppedUp")}
              value={refilled ? "refilled" : "left"}
              onChange={(value) => setRefilled(value === "refilled")}
              options={[
                { value: "refilled", label: t("water.check.refilled") },
                { value: "left", label: t("water.check.leftAsIs") },
              ]}
            />
            {refillField}
          </div>
        )}
        {!fresh && (
          <span className="text-[13px] leading-[18px] text-muted-foreground">
            {t("water.check.scalesHint")}
          </span>
        )}
        {drunk && (
          <SummaryRow
            label={
              "days" in drunk.over
                ? t("water.check.drunkOverDays", { count: drunk.over.days })
                : t("water.check.drunkOverHours", { count: drunk.over.hours })
            }
            detail={drunkDetail()}
          >
            {t("water.check.total", { ml: drunk.drunkMl })}
          </SummaryRow>
        )}
        {values.measured && !aboveLevel && (
          <p className="px-1 text-center text-[13px] leading-[18px] text-muted-foreground desktop:text-left">
            {t("water.check.freshPrompt")} {startFresh}
          </p>
        )}
        {fresh && gapDays !== null && (
          <p className="flex gap-2.5 rounded-[10px] bg-muted px-3.5 py-3 text-[13px] leading-[18px] text-muted-foreground">
            <span className="mt-px flex-none text-foreground">
              <InfoIcon size={16} />
            </span>
            <span>{t("water.check.freshNotice", { count: gapDays })}</span>
          </p>
        )}
        {fresh && (
          <p className="px-1 text-center text-[13px] leading-[18px] desktop:text-left">
            <button type="button" className={linkButton} onClick={() => setFresh(false)}>
              {t("water.check.freshBack")}
            </button>
          </p>
        )}
      </div>
    </Sheet>
  );
}

const fieldOf = (problem: "future" | "beforeLast" | "left" | "aboveLevel" | "refill") =>
  problem === "future" || problem === "beforeLast"
    ? "when"
    : problem === "aboveLevel"
      ? "left"
      : problem;
