import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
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
