import { Hono } from "hono";
import { compress } from "hono/compress";
import { secureHeaders } from "hono/secure-headers";
import { app } from "./app.js";
import { knownHostsOnly } from "./auth/hosts.js";
import { analyticsToken, usageLog } from "./demo/analytics.js";
import { demo } from "./demo/mode.js";
import { staticFiles } from "./staticFiles.js";

const clientDir = "dist/client";

// Self-hosted instances stay out of search results, password or not; only the
// public demo is meant to be found.
const robots = demo ? "User-agent: *\nAllow: /\nDisallow: /api/\n" : "User-agent: *\nDisallow: /\n";

export const web = new Hono()
  // First, so a refused host's 403 carries it too.
  .use(
    demo
      ? (_c, next) => next()
      : async (c, next) => {
          await next();
          c.header("X-Robots-Tag", "noindex");
        },
  )
  .use(knownHostsOnly)
  .use("/api/*", demo ? usageLog : (_c, next) => next())
  .use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        ...(analyticsToken && {
          scriptSrc: ["'self'", "https://static.cloudflareinsights.com"],
          connectSrc: ["'self'", "https://cloudflareinsights.com"],
        }),
        // Recharts and React set inline style attributes.
        styleSrc: ["'self'", "'unsafe-inline'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      xFrameOptions: "DENY",
      // HTTPS ends at the operator's proxy, which decides whether to pin it.
      strictTransportSecurity: false,
    }),
  )
  // Without a proxy in front, as on a LAN, nothing else compresses responses.
  .use("/api/*", compress())
  .route("/", app)
  .all("/api/*", (c) => c.json({ code: "not_found" }, 404))
  .get("/robots.txt", (c) => c.text(robots))
  .route("/", staticFiles(clientDir));
