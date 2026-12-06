import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { barTone } from "./water.js";
import { WaterChart } from "./WaterChart.js";

it("lists each day's water as text, saying which are estimated, unchecked or still going, up to today", () => {
  render(
    <WaterChart
      today="2026-12-05"
      usualMl={170}
      label="Daily water over the last 4 weeks"
      days={[
        { day: "2026-12-02", totalMl: 172, estimated: false },
        { day: "2026-12-03", totalMl: 195, estimated: true },
        { day: "2026-12-04", totalMl: null, estimated: false },
        { day: "2026-12-05", totalMl: 60, estimated: true },
        { day: "2026-12-06", totalMl: null, estimated: false },
      ]}
    />,
  );

  const table = screen.getByRole("table", { name: "Daily water over the last 4 weeks" });
  const rows = within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.textContent.replaceAll(" ", " "));
  expect(rows).toEqual([
    "Wednesday 2 December172 ml",
    "Thursday 3 December195 ml, estimated",
    "Friday 4 DecemberBowl not checked",
    "Saturday 5 December60 ml, Today so far · estimated",
  ]);
});

it("darkens a day from 25% above the usual, whenever it was, and not one just under", () => {
  const today = "2026-12-05";

  // 25% above 160 is 200, the margin the "Drinking more than usual" note uses.
  expect(barTone({ day: "2026-11-10", totalMl: 200 }, today, 160)).toBe("above");
  expect(barTone({ day: "2026-12-04", totalMl: 199 }, today, 160)).toBe("daily");
});

it("darkens nothing without a usual to compare with", () => {
  expect(barTone({ day: "2026-12-04", totalMl: 900 }, "2026-12-05", null)).toBe("daily");
});

it("keeps today lighter even when it is already above the usual", () => {
  expect(barTone({ day: "2026-12-05", totalMl: 900 }, "2026-12-05", 160)).toBe("today");
});

it("names the usual band and the days above it in the legend only once there is a usual", () => {
  const days = [
    { day: "2026-12-04", totalMl: 172, estimated: false },
    { day: "2026-12-05", totalMl: 60, estimated: false },
  ];
  const chart = (usualMl: number | null) => (
    <WaterChart today="2026-12-05" usualMl={usualMl} label="Daily water" days={days} />
  );

  const { rerender } = render(chart(null));
  expect(screen.getByText("Daily total")).toBeTruthy();
  expect(screen.getByText("Today so far")).toBeTruthy();
  expect(screen.queryByText("Usual")).toBeNull();
  expect(screen.queryByText("Above usual")).toBeNull();

  rerender(chart(170));
  expect(screen.getByText("Usual")).toBeTruthy();
  expect(screen.getByText("Above usual")).toBeTruthy();
});

it("names today in the legend only for a chart that reaches it", () => {
  const days = [
    { day: "2026-11-29", totalMl: 172, estimated: false },
    { day: "2026-11-30", totalMl: 180, estimated: false },
  ];
  const chart = (today: string) => (
    <WaterChart today={today} usualMl={170} label="Daily water" days={days} />
  );

  const { rerender } = render(chart("2026-12-05"));
  expect(screen.queryByText("Today so far")).toBeNull();

  rerender(chart("2026-11-30"));
  expect(screen.getByText("Today so far")).toBeTruthy();
});
