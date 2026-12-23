import { test } from "node:test";
import assert from "node:assert/strict";
import { record } from "./check.mjs";

const at = (s) => new Date(s);
const empty = () => ({ updated: null, components: {}, incidents: [] });

test("one outage is one incident, with a start and an end", () => {
  const d = empty();
  record(d, { website: "up" }, at("2026-12-23T15:00:00Z"));
  record(d, { website: "degraded" }, at("2026-12-23T15:10:00Z"));
  record(d, { website: "down" }, at("2026-12-23T15:20:00Z"));
  record(d, { website: "up" }, at("2026-12-23T15:30:00Z"));
  assert.deepEqual(d.incidents, [{ component: "website", state: "down", start: "2026-12-23T15:10:00.000Z", end: "2026-12-23T15:30:00.000Z", note: "" }]);
  assert.deepEqual(d.components.website.days, { "2026-12-23": { up: 2, bad: 2 } });
});

test("an unknown result is not counted and does not close an incident", () => {
  const d = empty();
  record(d, { database: "down" }, at("2026-12-23T15:00:00Z"));
  record(d, { database: "unknown" }, at("2026-12-23T15:10:00Z"));
  assert.equal(d.incidents[0].end, null);
  assert.deepEqual(d.components.database.days, { "2026-12-23": { up: 0, bad: 1 } });
});

test("days follow New York, and anything older than 90 days goes, except an open incident", () => {
  const d = empty();
  record(d, { website: "down", email: "down" }, at("2026-01-02T03:00:00Z"));
  assert.ok(d.components.website.days["2026-01-01"]);
  record(d, { website: "up" }, at("2026-01-02T04:00:00Z"));
  record(d, { website: "up" }, at("2026-06-01T15:00:00Z"));
  assert.deepEqual(Object.keys(d.components.website.days), ["2026-06-01"]);
  assert.deepEqual(d.incidents.map((i) => i.component), ["email"]);
});
