import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CheckBowlSheet } from "./CheckBowlSheet.js";
import type { WaterCheck } from "./water.js";

const settings = { timeZone: "UTC", dayStartsAt: "00:00" };
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

afterEach(() => vi.unstubAllGlobals());

const sentBody = (fetch: ReturnType<typeof open>): unknown => {
  const body = fetch.mock.calls[0]?.[1].body;
  return typeof body === "string" ? JSON.parse(body) : body;
};

function open(checks: WaterCheck[]) {
  const fetch = vi.fn<(request: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(Response.json({ id: 9 }, { status: 201 })),
  );
  vi.stubGlobal("fetch", fetch);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CheckBowlSheet
        petId={3}
        checks={checks}
        evaporationMlPerDay={10}
        settings={settings}
        onClose={() => undefined}
      />
    </QueryClientProvider>,
  );
  return fetch;
}

it("offers the last fill amount again, and sends what was left with the refill", async () => {
  const fetch = open([
    { id: 2, checkedAt: hoursAgo(24), leftMl: 300, refilledToMl: null },
    { id: 1, checkedAt: hoursAgo(48), leftMl: null, refilledToMl: 450 },
  ]);

  fireEvent.change(screen.getByLabelText("Left in the bowl"), { target: { value: "210" } });
  // 300 − 210, less a day's 10 ml of evaporation.
  expect(screen.getByText("Drunk over 1 day").parentElement?.parentElement?.textContent).toContain(
    "80",
  );
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(sentBody(fetch)).toEqual({
    leftMl: 210,
    refilledToMl: 450,
  });
});

it("sends no refill for a bowl left as it is", async () => {
  const fetch = open([{ id: 1, checkedAt: hoursAgo(48), leftMl: null, refilledToMl: 450 }]);

  fireEvent.change(screen.getByLabelText("Left in the bowl"), { target: { value: "210" } });
  fireEvent.click(screen.getByRole("button", { name: "Left as is" }));

  expect(screen.queryByLabelText("Refilled to")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(sentBody(fetch)).toEqual({
    leftMl: 210,
    refilledToMl: null,
  });
});

it("asks a first fill only how much went in", async () => {
  const fetch = open([]);

  expect(screen.queryByLabelText("Left in the bowl")).toBeNull();
  expect(screen.queryByText("Did you top it up?")).toBeNull();
  fireEvent.change(screen.getByLabelText("Filled to"), { target: { value: "500" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(sentBody(fetch)).toEqual({
    leftMl: null,
    refilledToMl: 500,
  });
});

it("says what the last check left when the bowl wasn't topped up, and when it was filled otherwise", () => {
  open([
    { id: 2, checkedAt: hoursAgo(24), leftMl: 300, refilledToMl: null },
    { id: 1, checkedAt: hoursAgo(48), leftMl: null, refilledToMl: 450 },
  ]);
  expect(screen.getByText(/^Checked on .+ \(yesterday\), 300\sml left$/)).toBeTruthy();
  cleanup();

  open([{ id: 1, checkedAt: hoursAgo(24), leftMl: 120, refilledToMl: 450 }]);
  expect(screen.getByText(/^Filled on .+ \(yesterday\)$/)).toBeTruthy();
});
