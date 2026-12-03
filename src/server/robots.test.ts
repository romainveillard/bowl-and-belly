import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

// Demo mode is read when the modules load, so each case imports the app afresh.
async function webWith(env: { demo: boolean }) {
  vi.resetModules();
  vi.stubEnv("BOWL_DEMO", String(env.demo));
  vi.stubEnv("BOWL_PASSWORD", "");
  vi.stubEnv("DATA_DIR", mkdtempSync(path.join(tmpdir(), "bowl-robots-")));
  const { web } = await import("./web.js");
  return web;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("a self-hosted instance", () => {
  it("asks search engines not to index any response, a refused host's included", async () => {
    const web = await webWith({ demo: false });

    const headers = await Promise.all(
      [
        "http://localhost/",
        "http://localhost/pets/1",
        "http://localhost/api/health",
        "http://localhost/robots.txt",
        "http://attacker.example/",
      ].map(async (url) => (await web.request(url)).headers.get("X-Robots-Tag")),
    );

    expect(headers).toEqual(["noindex", "noindex", "noindex", "noindex", "noindex"]);
  });

  it("disallows everything in robots.txt", async () => {
    const web = await webWith({ demo: false });

    const response = await web.request("http://localhost/robots.txt");

    expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
  });
});

describe("the demo", () => {
  it("lets search engines index it, all but the API", async () => {
    const web = await webWith({ demo: true });

    const page = await web.request("http://localhost/");
    const robots = await web.request("http://localhost/robots.txt");

    expect(page.headers.get("X-Robots-Tag")).toBeNull();
    expect(await robots.text()).toBe("User-agent: *\nAllow: /\nDisallow: /api/\n");
  });
});
