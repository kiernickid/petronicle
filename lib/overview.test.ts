import assert from "node:assert/strict";
import test from "node:test";
import type { Fact } from "./match.ts";
import { buildAlerts, buildTiles, earlier, latestByName } from "./overview.ts";
import { vaccineStatuses } from "./vaccines.ts";

const TODAY = "2026-12-24";
const fact = (kind: Fact["kind"], title: string, occurred_on: string | null, details: Fact["details"] = {}): Fact => ({
  kind,
  title,
  occurred_on,
  details,
});
const low = (title: string, date: string) => fact("lab", title, date, { result: "1", ref_low: "2", ref_high: "4", unit: "g" });
const fine = (title: string, date: string) => fact("lab", title, date, { result: "3", ref_low: "2", ref_high: "4", flag: "normal" });

test("an out-of-range lab raises an alert until a newer result is normal", () => {
  const [alert] = buildAlerts([low("ALT", "2026-03-12")], []);
  assert.equal(alert?.title, "ALT: below range");
  assert.equal(alert?.detail, "1 g on Mar 12, 2026. The lab's range is 2 to 4.");
  assert.deepEqual(buildAlerts([fine("ALT", "2026-10-01"), low("ALT", "2026-03-12")], []), []);
});

test("many out-of-range labs become one alert", () => {
  const alerts = buildAlerts(["ALT", "AST", "BUN"].map((t) => low(t, "2026-03-12")), []);
  assert.deepEqual(alerts.map((a) => a.title), ["3 lab results are out of range"]);
});

test("vaccines alert only when due soon or past due", () => {
  const records = [
    fact("vaccine", "Lyme", "2025-12-01", { status: "given", duration_months: "12" }),
    fact("vaccine", "Rabies", "2026-01-10", { status: "given", duration_months: "12" }),
    fact("vaccine", "Leptospirosis", "2026-09-14", { status: "given", duration_months: "12" }),
  ];
  const alerts = buildAlerts(records, vaccineStatuses(records, TODAY));
  assert.deepEqual(alerts.map((a) => a.title), ["Lyme vaccine was due Dec 1, 2026", "Rabies vaccine is due Jan 10, 2027"]);
});

test("every section has a tile, even with nothing on file", () => {
  const tiles = buildTiles([], [], []);
  assert.equal(tiles.length, 7);
  assert.ok(tiles.every((t) => t.fact === "None yet"));
});

test("tiles don't call pending or missing results normal", () => {
  const records = [fact("lab", "Heartworm", "2026-09-14", { flag: "pending" }), fact("medication", "Glandex", null, { status: "recommended" })];
  const tile = (s: string) => buildTiles(records, [], []).find((t) => t.section === s);
  assert.equal(tile("labs")?.fact, "1 pending");
  assert.equal(tile("medications")?.fact, "None listed as current");
});

test("earlier entries with the same name stay reachable", () => {
  const records = [fine("ALT", "2026-10-01"), low("ALT", "2026-03-12"), fine("AST", "2026-03-12")].map((r, i) => ({ ...r, id: String(i) }));
  const latest = latestByName(records, "lab");
  assert.deepEqual(latest.map((r) => r.id), ["0", "2"]);
  assert.deepEqual(earlier(latest[0]!, records).map((r) => r.id), ["1"]);
});
