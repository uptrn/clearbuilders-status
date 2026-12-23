// Checks clearbuildersusa.com from outside and writes the result to site/data.json.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SITE = "https://clearbuildersusa.com";
const KEEP_DAYS = 90;
const FILE = new URL("./site/data.json", import.meta.url);

// The live app sleeps when idle and needs a few seconds to wake, so allow 30 s.
const get = (url) => fetch(url, { signal: AbortSignal.timeout(30_000), headers: { "user-agent": "clearbuilders-status" }, cache: "no-store" });
const page = async (url, text) => {
  const r = await get(url);
  return r.ok && (await r.text()).includes(text) ? "up" : "down";
};

export const checks = {
  website: () => page(`${SITE}/`, "Clear Builders").catch(() => "down"),
  login: () => page(`${SITE}/login`, "Clear Builders").catch(() => "down"),
  // No answer at all says nothing about the database; the website check already reports that.
  database: async () => {
    try { return (await (await get(`${SITE}/api/health`)).json()).db === "ok" ? "up" : "down"; } catch { return "unknown"; }
  },
  // Email is sent by Resend, which publishes its own status.
  email: async () => {
    try {
      const { components } = await (await get("https://resend-status.com/api/v2/summary.json")).json();
      const s = components.find((c) => c.name === "Single Email")?.status;
      return !s ? "unknown" : s === "operational" ? "up" : s === "major_outage" ? "down" : "degraded";
    } catch { return "unknown"; }
  },
};

/** Adds one round of results: today's counts, and an incident that opens on the first bad result and closes on the next good one. */
export function record(data, results, now) {
  const day = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const oldest = day(new Date(now.getTime() - (KEEP_DAYS - 1) * 86_400_000));
  data.updated = now.toISOString();
  for (const [id, state] of Object.entries(results)) {
    const c = (data.components[id] ??= { state, days: {} });
    c.state = state;
    if (state === "unknown") continue;
    const today = (c.days[day(now)] ??= { up: 0, bad: 0 });
    today[state === "up" ? "up" : "bad"]++;
    for (const d of Object.keys(c.days)) if (d < oldest) delete c.days[d];
    const open = data.incidents.find((i) => i.component === id && !i.end);
    if (state === "up") { if (open) open.end = data.updated; }
    else if (!open) data.incidents.unshift({ component: id, state, start: data.updated, end: null, note: "" });
    else if (state === "down") open.state = "down";
  }
  data.incidents = data.incidents.filter((i) => !i.end || day(new Date(i.end)) >= oldest);
  return data;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const run = async () => Object.fromEntries(await Promise.all(Object.entries(checks).map(async ([id, f]) => [id, await f()])));
  let results = await run();
  if (Object.values(results).some((s) => s === "down")) {
    // One bad answer can be a network hiccup: only a second one counts.
    await new Promise((r) => setTimeout(r, 20_000));
    results = await run();
  }
  if (results.website === "down" && !(await get("https://api.github.com/zen").then(() => true, () => false))) {
    console.error("This machine has no internet, so nothing was recorded.");
    process.exit(1);
  }
  writeFileSync(FILE, JSON.stringify(record(JSON.parse(readFileSync(FILE, "utf8")), results, new Date()), null, 1) + "\n");
  console.log(results);
}
