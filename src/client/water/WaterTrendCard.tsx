import { useTranslation } from "react-i18next";
import { WaterBowlIcon } from "../components/icons.js";
import { Notice } from "../components/ui/feedback/Notice.js";
import { Card } from "../components/ui/layout/Card.js";
import { formatNumber } from "../lib/format.js";
import { useIsDesktop } from "../lib/useIsDesktop.js";
import { CheckBowlButton } from "./CheckBowlButton.js";
import { WaterChart } from "./WaterChart.js";
import { useWater } from "./water.js";

function TrendStat({ value, unit, note }: { value: string; unit: string; note: string }) {
  return (
    <div className="flex flex-1 flex-col gap-0.5 desktop:flex-none">
      <span className="flex items-baseline gap-1">
        <span className="font-display text-[22px] font-semibold tabular-nums desktop:text-[26px]">
          {value}
        </span>
        <span className="text-[13px] text-muted-foreground desktop:text-sm">{unit}</span>
      </span>
      <span className="text-caption text-muted-foreground desktop:text-[13px]">{note}</span>
    </div>
  );
}

/**
 * The profile's water over the last four weeks, against the pet's own usual.
 * Loaded on demand, with the charts.
 */
export function WaterTrendCard({ petId }: { petId: number }) {
  const { t, i18n } = useTranslation();
  const { data: water } = useWater(petId);
  const isDesktop = useIsDesktop();

  if (!water) {
    return null;
  }
  const { trend } = water;
  const hasBowlDays = water.days.some((day) => day.totalMl !== null && day.day !== water.today);
  const stats = trend.recentMl !== null && (
    <>
      <TrendStat
        value={formatNumber(trend.recentMl, i18n.language)}
        unit={t("water.trend.perDay")}
        note={t("water.trend.averageWeek")}
      />
      {trend.recentMlPerKg !== null && (
        <TrendStat
          value={formatNumber(trend.recentMlPerKg, i18n.language)}
          unit={t("water.trend.perKg")}
          note={t("water.trend.bowlAndFood")}
        />
      )}
    </>
  );

  return (
    <>
      <Card className="gap-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 desktop:gap-3.5">
            <span
              aria-hidden="true"
              className="flex size-10 flex-none items-center justify-center rounded-[10px] bg-wet text-wet-foreground desktop:size-11"
            >
              <WaterBowlIcon size={20} />
            </span>
            <div className="flex flex-col gap-0.5">
              <h2 className="text-base font-semibold">{t("water.trend.title")}</h2>
              <span className="text-[13px] text-muted-foreground">{t("water.trend.subtitle")}</span>
            </div>
          </div>
          <div className="flex items-center gap-7 whitespace-nowrap max-desktop:hidden">
            {stats}
            <CheckBowlButton petId={petId} evaporationMlPerDay={water.evaporationMlPerDay} />
          </div>
        </div>
        {trend.drinkingMore && trend.recentMl !== null && trend.usualMl !== null && (
          <Notice tone="warning" role="status">
            <strong>{t("water.trend.moreTitle")}</strong>{" "}
            {t("water.trend.moreBody", { recent: trend.recentMl, usual: trend.usualMl })}
          </Notice>
        )}
        {hasBowlDays ? (
          <WaterChart
            days={water.days}
            today={water.today}
            usualMl={trend.usualMl}
            label={t("water.trend.chartLabel")}
            highlightRecent={trend.drinkingMore}
            height={isDesktop ? 190 : 150}
          />
        ) : (
          <span className="text-sm text-muted-foreground">{t("water.trend.empty")}</span>
        )}
        {stats && (
          <div className="flex gap-4 border-t border-border pt-3 desktop:hidden">{stats}</div>
        )}
      </Card>
      <span className="text-[13px] leading-[19px] text-muted-foreground desktop:hidden">
        {t("water.trend.footnote")}
      </span>
    </>
  );
}
