import assert from "node:assert/strict";
import { test } from "node:test";
import { addMonths, ageText, cleanDate } from "./dates.ts";
import { birthDate, toCandidates, type Extraction } from "./extraction.ts";
import type { Details, Kind } from "./fields.ts";
import { match, vaccineCategories } from "./match.ts";
import { sniff } from "./storage.ts";
import { vaccineStatuses } from "./vaccines.ts";

const fact = (kind: Kind, title: string, occurred_on: string | null, details: Details = {}) => ({
  kind,
  title,
  occurred_on,
  details,
});
const lab = (title: string, date: string, flag: string, result = "") => fact("lab", title, date, { flag, result });

test("dates: rejects impossible dates and clamps month ends", () => {
  assert.equal(cleanDate("2026-02-30"), null);
  assert.equal(cleanDate("09/14/2026"), null);
  assert.equal(cleanDate("2028-02-29"), "2028-02-29");
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2026-09-14", 12), "2027-09-14");
  assert.equal(addMonths("2026-01-15", -2), "2025-11-15");
  assert.equal(ageText("2024-03-20", "2026-08-20"), "2 years, 5 months");
  assert.equal(ageText("2024-02-21", "2026-08-20"), "2 years, 5 months");
});

test("birth date: estimated from a stated age only when there is a date to count from", () => {
  const patient = { birth_date: "", age_years: 2, age_months: 5, age_as_of: "2026-08-20" } as Extraction["patient"];
  assert.deepEqual(birthDate(patient), { date: "2024-03-20", estimated: true });
  assert.equal(birthDate({ ...patient, age_as_of: "" }), null);
  assert.deepEqual(birthDate({ ...patient, birth_date: "2024-03-09" }), { date: "2024-03-09", estimated: false });
});

test("labs: the same result printed by the clinic and the lab is a duplicate", () => {
  const onFile = [lab("Heartworm Antigen", "2026-09-15", "normal", "Negative")];
  assert.equal(match(lab("Heartworm antigen®", "2026-09-14", "normal", "Negative"), onFile).type, "duplicate");
  assert.equal(match(lab("Heartworm Antigen", "2026-09-14", "abnormal", "Positive"), onFile).type, "new");
  assert.equal(match(lab("Heartworm Antigen", "2027-09-14", "normal", "Negative"), onFile).type, "new");
});

test("labs: a result completes a pending test, and a pending note never replaces a result", () => {
  const pending = [lab("Heartworm test", "2026-09-14", "pending")];
  assert.equal(match(lab("Heartworm Antigen", "2026-09-15", "normal", "Negative"), pending).type, "updates");
  assert.equal(match(lab("Heartworm Antigen", "2027-09-15", "normal", "Negative"), pending).type, "new");
  const done = [lab("Heartworm Antigen", "2026-09-15", "normal", "Negative")];
  assert.equal(match(lab("Heartworm test", "2026-09-14", "pending"), done).type, "duplicate");
});

test("other kinds: duplicates need the same date, dose or amount", () => {
  const weight = [fact("weight", "Weight", "2026-09-14", { value: "22", unit: "lb" })];
  assert.equal(match(fact("weight", "Weight", "2026-09-14", { value: "9.98", unit: "kg" }), weight).type, "duplicate");
  assert.equal(match(fact("weight", "Weight", "2026-09-14", { value: "40", unit: "lb" }), weight).type, "new");

  const shot = [fact("vaccine", "Leptospirosis Vaccine 1 Year", "2026-09-14", { status: "given" })];
  assert.equal(match(fact("vaccine", "Lepto", "2026-09-14", { status: "given" }), shot).type, "duplicate");
  assert.equal(match(fact("vaccine", "Lepto", "2027-09-14", { status: "given" }), shot).type, "new");

  const med = [fact("medication", "Apoquel", "2026-01-01", { status: "current", dose: "5.4 mg" })];
  assert.equal(match(fact("medication", "Apoquel", "2026-06-01", { status: "current", dose: "16 mg" }), med).type, "new");
});

test("vaccines: names map to what they protect against", () => {
  assert.deepEqual(vaccineCategories("Vanguard B Oral Bordetella Vaccine"), ["Bordetella"]);
  assert.deepEqual(vaccineCategories("DHPP"), ["DHPP"]);
  assert.deepEqual(vaccineCategories("DA2PP"), ["DHPP"]);
  assert.deepEqual(vaccineCategories("DHLPP"), ["DHPP", "Leptospirosis"]);
  assert.deepEqual(vaccineCategories("FVRCP + FeLV"), ["FVRCP", "FeLV"]);
  // Parainfluenza is part of DHPP and is not canine influenza.
  assert.deepEqual(vaccineCategories("DHPP (distemper, hepatitis, parainfluenza, parvovirus)"), ["DHPP"]);
  assert.deepEqual(vaccineCategories("Canine influenza"), ["Influenza"]);
  assert.deepEqual(vaccineCategories("Feline distemper"), ["FVRCP"]);
});

test("vaccines: due dates come only from the record", () => {
  const given = (title: string, date: string | null, extra: Details = {}) => fact("vaccine", title, date, { status: "given", ...extra });
  const state = (records: ReturnType<typeof fact>[], today: string) => vaccineStatuses(records, today).map((s) => [s.category, s.state, s.due]);
  const lepto = given("Leptospirosis", "2026-09-14", { duration_months: "12" });

  assert.deepEqual(state([lepto], "2026-12-24"), [["Leptospirosis", "up_to_date", "2027-09-14"]]);
  assert.deepEqual(state([lepto], "2027-09-10"), [["Leptospirosis", "due_soon", "2027-09-14"]]);
  assert.deepEqual(state([lepto], "2027-09-15"), [["Leptospirosis", "past_due", "2027-09-14"]]);
  assert.deepEqual(state([given("Bordetella", "2026-09-14")], "2026-12-24"), [["Bordetella", "no_due_date", null]]);
  assert.deepEqual(state([fact("vaccine", "Rabies", "2026-09-14", { status: "reported_current" })], "2026-12-24"), [["Rabies", "reported_only", null]]);
  assert.deepEqual(state([fact("vaccine", "Influenza", "2026-09-14", { status: "declined" })], "2026-12-24"), [["Influenza", "declined", null]]);
});

test("vaccines: every dated dose is kept with how long it lasts", () => {
  const dose = (date: string, extra: Details = {}) => fact("vaccine", "Leptospirosis", date, { status: "given", ...extra });
  const [lepto] = vaccineStatuses([dose("2026-09-14", { duration_months: "12" }), dose("2025-10-02", { next_due: "2026-10-02" }), dose("2024-10-01")], "2026-12-24");
  assert.deepEqual(lepto!.doses, [
    { date: "2024-10-01", until: null },
    { date: "2025-10-02", until: "2026-10-02" },
    { date: "2026-09-14", until: "2027-09-14" },
  ]);
  assert.equal(lepto!.record.occurred_on, "2026-09-14");
});

test("extraction: values that are blank or don't fit the field are dropped, never defaulted", () => {
  const source = { page: 2, quote: "q" };
  const x = {
    facts: [
      { kind: "vaccine", title: "Rabies", date: "not a date", status: "active", details: [{ field: "next_due", value: "2027-13-01" }, { field: "product", value: " " }, { field: "dose", value: "1 ml" }], ...source },
      { kind: "weight", title: "Weight", date: "2026-09-14", status: "unknown", details: [{ field: "value", value: "22" }, { field: "unit", value: "LB" }], ...source },
      { kind: "lab", title: "ALT", date: "2026-09-14", status: "abnormal", details: [{ field: "result", value: "182" }], ...source },
    ],
  } as unknown as Extraction;
  assert.deepEqual(toCandidates(x).map((c) => [c.kind, c.occurred_on, c.details]), [
    ["weight", "2026-09-14", { value: "22", unit: "lb" }],
    ["vaccine", null, {}],
    ["lab", "2026-09-14", { flag: "abnormal", result: "182" }],
  ]);
});

test("uploads: file type comes from the contents", () => {
  assert.equal(sniff(Buffer.from("%PDF-1.7\n")), "application/pdf");
  assert.equal(sniff(Buffer.from("<html><script>")), null);
});
