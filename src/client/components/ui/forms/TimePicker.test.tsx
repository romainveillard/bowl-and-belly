import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TimePicker } from "./TimePicker.js";

beforeEach(() => {
  // Desktop, where a typed time is applied in the panel under the field.
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// Settings save on every change, so a half-typed time must never get through.
it("hands over a typed time once it is finished, not at each keystroke", () => {
  const onChange = vi.fn<(time: string) => void>();
  render(<TimePicker id="start" label="Day starts at" value="00:00" onChange={onChange} />);

  fireEvent.click(screen.getByRole("button", { name: "Day starts at 00:00" }));
  const input = screen.getByRole("textbox", { name: "Day starts at" });
  for (const typed of ["0", "03", "03:", "03:3", "03:30"]) {
    fireEvent.change(input, { target: { value: typed } });
  }
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(input, { key: "Enter" });
  expect(onChange.mock.calls).toEqual([["03:30"]]);
});

it("hands over nothing when the time is closed unchanged", () => {
  const onChange = vi.fn<(time: string) => void>();
  render(<TimePicker id="start" label="Day starts at" value="00:00" onChange={onChange} />);

  fireEvent.click(screen.getByRole("button", { name: "Day starts at 00:00" }));
  fireEvent.click(screen.getByRole("option", { name: "00:00" }));

  expect(onChange).not.toHaveBeenCalled();
});
