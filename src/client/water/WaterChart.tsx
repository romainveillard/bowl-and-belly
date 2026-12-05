import { useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  Cell,
  ComposedChart,
  ReferenceArea,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { ChartDetails, placeDetails, useChosenMark } from "../insights/charts/ChartDetails.js";
import { ChartTable } from "../insights/charts/ChartTable.js";
import { markColour } from "../insights/charts/colours.js";
import { LegendItem } from "../insights/charts/Legend.js";
import { formatAppDay } from "../lib/format.js";
import type { WaterSummary } from "./water.js";

const colours = {
  daily: "var(--color-water)",
  recent: "var(--color-water-strong)",
  today: "var(--color-water-soft)",
  usual: "var(--color-muted)",
  ink: "var(--color-foreground)",
  muted: "var(--color-muted-foreground)",
  axis: "var(--color-border)",
};

/** The last days of the chart the trend compares with the ones before. */
const RECENT_DAYS = 7;
/** A date under every seventh bar. */
const LABEL_EVERY = 7;
/** How far either side of the usual figure its band reaches. */
const USUAL_BAND = 0.1;

/**
 * One bar per day over a band at the pet's usual: lighter for today while it
 * is still going, darker for the last week when it stands out, and none for
 * a day whose bowl hasn't been checked or is still to come.
 */
export function WaterChart({
  days,
  today,
  usualMl,
  label,
  highlightRecent = false,
  height = 150,
  axis = "date",
}: {
  days: WaterSummary["days"];
  today: string;
  usualMl: number | null;
  label: string;
  highlightRecent?: boolean;
  height?: number;
  /** A date every seventh day; weekday names for a week; day numbers for a month. */
  axis?: "date" | "weekday" | "monthDay";
}) {
  const { t, i18n } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useChosenMark();

  const top = Math.max(
    ...days.map((day) => day.totalMl ?? 0),
    (usualMl ?? 0) * (1 + USUAL_BAND),
    1,
  );
  const labelOf = (day: string, index: number) => {
    if (axis === "weekday") {
      return formatAppDay(day, i18n.language, { weekday: "short" });
    }
    if (index % LABEL_EVERY !== 0) {
      return "";
    }
    return axis === "monthDay"
      ? String(Number(day.slice(8)))
      : formatAppDay(day, i18n.language, { day: "numeric", month: "short" });
  };
  const data = days.map((day, index) => ({
    ...day,
    label: labelOf(day.day, index),
    recent: index >= days.length - RECENT_DAYS,
  }));
  const choose = (bar: { x: number; y: number; width: number }, index: number) => {
    const day = data[index];
    if (day) {
      setChosen({ key: day.day, ...bar, chartWidth: box.current?.clientWidth ?? 0 });
    }
  };
  const chosenDay = chosen && data.find((day) => day.day === chosen.key);
  const noteOf = (day: (typeof data)[number]) =>
    [
      ...(day.day === today ? [t("water.trend.legendToday")] : []),
      ...(day.estimated ? [t("water.estimated")] : []),
    ].join(" · ");
  const longDay = (day: string) =>
    formatAppDay(day, i18n.language, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="flex flex-col gap-3">
      <ChartTable
        caption={label}
        columns={[t("water.trend.day"), t("water.trend.water")]}
        rows={data
          .filter((day) => day.day <= today)
          .map((day) => ({
            key: day.day,
            cells: [
              longDay(day.day),
              day.totalMl === null
                ? t("water.trend.noBowl")
                : [t("water.trend.value", { ml: day.totalMl }), noteOf(day)]
                    .filter(Boolean)
                    .join(", "),
            ],
          }))}
      />
      {/* Hidden from screen readers, which have the table; the details are pointer only. */}
      <div ref={box} aria-hidden="true" className="relative" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: colours.axis }}
              // A date is nudged right: centred under so narrow a bar, the first would be cut off.
              tick={{ fontSize: 11, fill: colours.muted, dx: axis === "date" ? 12 : 0 }}
              interval={0}
            />
            <YAxis hide domain={[0, Math.ceil(top * 1.08)]} />
            {usualMl !== null && (
              <ReferenceArea
                y1={usualMl * (1 - USUAL_BAND)}
                y2={usualMl * (1 + USUAL_BAND)}
                fill={colours.usual}
                fillOpacity={1}
                stroke="none"
              />
            )}
            <Bar
              dataKey="totalMl"
              radius={axis === "weekday" ? 5 : 2}
              maxBarSize={axis === "weekday" ? 30 : 18}
              isAnimationActive={false}
              className="cursor-pointer"
              onMouseEnter={(bar, index) => choose(bar, index)}
              onMouseLeave={() => setChosen(null)}
              onClick={(bar, index) => choose(bar, index)}
            >
              {data.map((day) => (
                <Cell
                  key={day.day}
                  // An outline lifts the paler bars to 3:1 against the card.
                  stroke={day.day === chosen?.key ? colours.ink : markColour("waterOutline")}
                  strokeWidth={day.day === chosen?.key ? 2 : 1}
                  fill={
                    day.day === today
                      ? colours.today
                      : highlightRecent && day.recent
                        ? colours.recent
                        : colours.daily
                  }
                />
              ))}
            </Bar>
          </ComposedChart>
        </ResponsiveContainer>
        {chosen && chosenDay && chosenDay.totalMl !== null && (
          <ChartDetails
            lines={{
              date: formatAppDay(chosenDay.day, i18n.language, {
                weekday: "short",
                day: "numeric",
                month: "short",
              }),
              value: t("water.trend.value", { ml: chosenDay.totalMl }),
              note: noteOf(chosenDay),
            }}
            place={placeDetails(chosen, chosen.chartWidth, height, noteOf(chosenDay) ? 72 : 52)}
          />
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        <LegendItem label={t("water.trend.legendDaily")} line="border-t-[3px] border-water" />
        <LegendItem label={t("water.trend.legendUsual")} line="border-t-[10px] border-muted" />
        <LegendItem label={t("water.trend.legendToday")} line="border-t-[3px] border-water-soft" />
      </div>
    </div>
  );
}
