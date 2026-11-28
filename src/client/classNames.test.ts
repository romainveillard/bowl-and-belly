import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

// Plain `hidden` loses to any display utility emitted after it in the built CSS
// (inline-flex from the button base, for one), and nothing flags the clash.
const hidden = /(?<![\w:-])hidden(?![\w-])/;
const desktopDisplay =
  /(?<![\w-])desktop:(block|inline-block|inline|flex|inline-flex|grid|inline-grid|contents|flow-root|list-item|table|inline-table|table-[\w-]+)(?![\w-])/;
const literal = /"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

it("hides desktop-only elements with max-desktop:hidden, not hidden plus a desktop: display", () => {
  const files = fs
    .globSync("**/*.{ts,tsx}", { cwd: import.meta.dirname })
    .filter((file) => !/\.test\.tsx?$/.test(file));
  const offenders = files.flatMap((file) => {
    const source = fs.readFileSync(path.join(import.meta.dirname, file), "utf8");
    return [...source.matchAll(literal)]
      .filter(([text]) => hidden.test(text) && desktopDisplay.test(text))
      .map(({ 0: text, index }) => `${file}:${source.slice(0, index).split("\n").length} ${text}`);
  });

  expect(files.length).toBeGreaterThan(0);
  expect(
    offenders,
    'Write "<display> max-desktop:hidden" instead of "hidden desktop:<display>"',
  ).toEqual([]);
});
