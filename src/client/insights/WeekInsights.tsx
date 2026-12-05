import { useTranslation } from "react-i18next";
import { NoValue } from "../components/Figures.js";
import { addDays, appDayOf } from "../../shared/app-day.js";
import { periodIntake, WEIGHT_CHART_DAYS } from "../../shared/insights.js";
import { Card, CardHeading } from "../components/ui/layout/Card.js";
import { isOverTarget } from "../lib/dayStatus.js";
import { formatAppDay, formatAppDayRange, formatInstantDay, formatKg } from "../lib/format.js";
import { targetOn, usePet } from "../pets/pets.js";
import { IntakeChart } from "./charts/IntakeChart.js";
import { WeightChart } from "./charts/WeightChart.js";
import type { PeriodViewProps } from "./PeriodBar.js";
import { periodSpan } from "./period.js";
import { AverageStat, Stat, TargetStat } from "./Stat.js";
import { useInsights } from "./useInsights.js";
import { WaterInsightsCard, WaterStat } from "./WaterInsights.js";
import { useSettings } from "../settings/settings.js";

export function WeekInsights({ petId, today, from }: PeriodViewProps) {
  const { t, i18n } = useTranslation();
  const { start, end, atLatest: isCurrentWeek } = periodSpan("week", from, today);
  const weightsFrom = addDays(today, 1 - WEIGHT_CHART_DAYS);
  // A week more, so the rolling average is whole from the first day shown.
  const { data } = useInsights(petId, start, end, addDays(weightsFrom, -7));
  const { data: pet } = usePet(petId);
  const { data: settings } = useSettings();

  const range = formatAppDayRange(start, end, i18n.language, { day: "numeric", month: "short" });

  if (!data || !pet || !settings) {
    return null;
  }

  const [week] = periodIntake(data.days, "week", data.today);
  const counted = data.days.filter(
    (day) => day.fed && day.day !== data.today && day.targetKcal !== null,
  );
  const over = counted.filter((day) => isOverTarget(day.eatenKcal, day.targetKcal));
  const overNames = new Intl.ListFormat(i18n.language, { type: "conjunction" }).format(
    over.map((day) => formatAppDay(day.day, i18n.language, { weekday: "long" })),
  );

  // The target that applied at the end of the week shown, or today for this week.
  const lastDay = isCurrentWeek ? data.today : end;
  const targetRow = targetOn(pet, lastDay);
  const latest = pet.weights[0];
  const weightNote =
    latest && formatInstantDay(latest.measuredAt, settings, pet.today, i18n.language);

  return (
    <>
      <div
        className={`flex gap-3 desktop:grid desktop:gap-4 ${data.water ? "desktop:grid-cols-5" : "desktop:grid-cols-4"}`}
      >
        <AverageStat averageKcal={week?.averageKcal ?? null} row={targetRow} />
        <TargetStat pet={pet} row={targetRow} />
        <Stat
          className="max-desktop:hidden"
          label={t("insights.onOrUnder")}
          value={counted.length === 0 ? <NoValue /> : counted.length - over.length}
          unit={t("insights.ofDays", { count: counted.length })}
          note={
            counted.length === 0
              ? undefined
              : over.length === 0
                ? t("insights.noneOver")
                : t("insights.wentOver", { days: overNames })
          }
        />
        <Stat
          label={t("insights.weight")}
          value={latest ? formatKg(latest.weightG, i18n.language) : <NoValue />}
          unit={t("common.kg")}
          note={
            weightNote && (
              <>
                <span className="desktop:hidden">{weightNote}</span>
                <span className="max-desktop:hidden">
                  {t("insights.lastWeighed", { date: weightNote })}
                </span>
              </>
            )
          }
        />
        {data.water && <WaterStat water={data.water} />}
      </div>

      <Card>
        <CardHeading title={t("insights.calories")} />
        <IntakeChart
          days={data.days}
          today={data.today}
          label={t("insights.caloriesLabel", { range })}
        />
      </Card>

      {data.weights.some((reading) => appDayOf(new Date(reading.at), settings) >= weightsFrom) && (
        <Card>
          <CardHeading title={t("insights.weightChart")} hint={t("insights.lastWeeks")} />
          <WeightChart
            readings={data.weights}
            from={weightsFrom}
            to={data.today}
            tickEvery={14}
            daySettings={settings}
            label={t("insights.weightLabel")}
          />
        </Card>
      )}

      {data.water && (
        <WaterInsightsCard
          water={data.water}
          today={data.today}
          label={t("insights.waterLabel", { range })}
          axis="weekday"
        />
      )}
    </>
  );
}
