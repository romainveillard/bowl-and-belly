import { useTranslation } from "react-i18next";
import { Card, CardHeading } from "../components/ui/layout/Card.js";
import { NoValue } from "../components/Figures.js";
import { formatNumber } from "../lib/format.js";
import { WaterChart } from "../water/WaterChart.js";
import { Stat } from "./Stat.js";
import type { Insights } from "./useInsights.js";

type Water = NonNullable<Insights["water"]>;

/** Desktop only: the period's water per kilo of the latest weight. */
export function WaterStat({ water }: { water: Water }) {
  const { t, i18n } = useTranslation();
  return (
    <Stat
      className="max-desktop:hidden"
      label={t("water.trend.water")}
      value={
        water.averageMlPerKg === null ? (
          <NoValue />
        ) : (
          formatNumber(water.averageMlPerKg, i18n.language)
        )
      }
      unit={t("water.trend.perKg")}
      note={t("water.trend.bowlAndFood")}
    />
  );
}

/** A week's or a month's water, day by day against the usual of the weeks before it. */
export function WaterInsightsCard({
  water,
  today,
  label,
  axis,
  height,
}: {
  water: Water;
  today: string;
  /** Names the chart for screen readers, with its period. */
  label: string;
  axis: "weekday" | "monthDay";
  height?: number;
}) {
  const { t, i18n } = useTranslation();
  const hasBars = water.days.some((day) => day.totalMl !== null && day.day !== today);

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <CardHeading title={t("water.trend.title")} hint={t("insights.dailyAverage")} />
        {water.averageMl !== null && (
          <span className="flex items-baseline gap-1">
            <span className="font-display text-figure font-semibold tabular-nums">
              {formatNumber(water.averageMl, i18n.language)}
            </span>
            <span className="text-sm text-muted-foreground">{t("water.trend.perDay")}</span>
          </span>
        )}
      </div>
      {hasBars ? (
        <WaterChart
          days={water.days}
          today={today}
          usualMl={water.usualMl}
          label={label}
          axis={axis}
          {...(height === undefined ? {} : { height })}
        />
      ) : (
        <span className="text-sm text-muted-foreground">{t("insights.noWater")}</span>
      )}
    </Card>
  );
}
