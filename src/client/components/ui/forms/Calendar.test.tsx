import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Calendar } from "./Calendar.js";

it("reaches a day years back through the years, then the months", () => {
  const onChoose = vi.fn<(day: string) => void>();
  render(<Calendar value={null} today="2026-11-29" initialView="years" onChoose={onChoose} />);

  // This year ends the page, and the years after it can't be chosen.
  expect(screen.getByText("2015–2026")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Earlier years" }));
  fireEvent.click(screen.getByRole("button", { name: "2009" }));
  fireEvent.click(screen.getByRole("button", { name: "May 2009" }));
  fireEvent.click(screen.getByRole("button", { name: /14 May 2009/ }));

  expect(onChoose).toHaveBeenCalledWith("2009-05-14");
});

it("greys out the months still to come in this year", () => {
  render(<Calendar value="2026-11-20" today="2026-11-29" onChoose={() => undefined} />);

  fireEvent.click(screen.getByRole("button", { name: "November 2026, choose another month" }));
  fireEvent.click(screen.getByRole("button", { name: "2026" }));

  expect(screen.getByRole<HTMLButtonElement>("button", { name: "November 2026" }).disabled).toBe(
    false,
  );
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "December 2026" }).disabled).toBe(
    true,
  );
});
