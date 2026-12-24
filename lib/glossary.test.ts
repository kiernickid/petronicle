import assert from "node:assert/strict";
import { test } from "node:test";
import { explainLab, explainResult, explainVaccine } from "./glossary.ts";
import { headline } from "./headline.ts";
import { labRange, numeric, rangeText } from "./ranges.ts";

const short = (title: string) => explainLab(title)?.short ?? null;

test("glossary: every test on a real wellness panel is explained", () => {
  const titles = `A/G ratio;ALB;ALKP;ALT;AST;Absolute basophils;Absolute eosinophils;Absolute lymphocytes;Absolute monocytes;
Absolute neutrophils;Absolute reticulocytes;Anaplasma spp.;B/C ratio;BUN/UREA;Basophils %;Calcium;Chloride;Cholesterol;Creatinine;
Cystoisospora Antigen;Direct bilirubin;Ehrlichia spp.;Eosinophils %;Fecal ova & parasites exam;Flea Tapeworm Antigen;Globulin;Glucose;
HCT;HGB;Heartworm Antigen;Hookworm;Indirect bilirubin;Lyme (Borrelia burgdorferi);Lymphocytes %;MCH;MCHC;MCV;Monocytes %;Na/K ratio;
Ova & Parasites - Zinc Sulfate Centrifugation;Phosphorus;Platelets;Potassium;RBC;RDW;RETIC-HGB;Reticulocyte count;Roundworm Antigen;SDMA;
Segmented neutrophils %;Sodium;Taeniid Tapeworm Antigen;Tapeworm (Dipylidium) antigen;Total bilirubin;Total protein;WBC;Whipworm`;
  assert.deepEqual(titles.split(/;\s*/).filter((t) => !explainLab(t)), []);
});

test("glossary: similar names get their own explanation", () => {
  assert.equal(short("RETIC-HGB"), "Iron in new red blood cells");
  assert.equal(short("Alkaline Phosphatase"), "Liver and bone enzyme");
  assert.equal(short("Phosphorus"), "Mineral the kidneys balance");
  assert.equal(short("Indirect bilirubin"), "Pigment waiting for the liver");
  assert.equal(short("Direct bilirubin"), "Pigment the liver has processed");
  assert.equal(short("Hemoglobin"), "Carries oxygen");
  assert.equal(short("Taeniid Tapeworm Antigen"), "Caught from prey");
  assert.equal(short("Na/K ratio"), "Compares sodium and potassium");
});

test("glossary: unknown tests get no explanation rather than a wrong one", () => {
  for (const title of ["Urine glucose", "Urine WBC", "ALT/AST ratio", "Mystery marker"]) assert.equal(explainLab(title), null, title);
  assert.equal(explainVaccine("Rattlesnake"), null);
});

test("glossary: the result picks the matching sentence", () => {
  const heartworm = explainLab("Heartworm Antigen")!;
  assert.match(explainResult(heartworm, "Negative", null)!, /^Negative/);
  assert.match(explainResult(heartworm, "Positive", null)!, /^Positive/);
  assert.match(explainResult(explainLab("Ova & Parasites")!, "No ova or parasites seen", null)!, /^None/);
  assert.match(explainResult(explainLab("ALT")!, "231", "above")!, /^A high/);
  assert.equal(explainResult(explainLab("ALT")!, "50", "inside"), null);
});

test("ranges: only plain numbers are placed on a bar", () => {
  assert.equal(numeric("1,234"), 1234);
  assert.equal(numeric("1.1 mg/dL"), 1.1);
  assert.equal(numeric("<0.1"), 0.1);
  for (const text of ["2-5/HPF", "1+", "1:40", "Negative", "", undefined]) assert.equal(numeric(text), null, text);
  assert.equal(labRange({ result: "12.5" }), null);
});

test("ranges: a result barely outside is drawn outside, and one on the edge inside", () => {
  const low = labRange({ result: "23.6", ref_low: "23.8", ref_high: "28.3" })!;
  assert.equal(low.state, "below");
  assert.ok(low.position < 20);
  const edge = labRange({ result: "0.1", ref_low: "0.0", ref_high: "0.1" })!;
  assert.equal(edge.state, "inside");
  assert.ok(edge.position < 80);
  const above = labRange({ result: "900", ref_high: "14" })!;
  assert.deepEqual([above.state, above.position, rangeText(above, "ug/dL")], ["above", 97, "up to 14 ug/dL"]);
});

test("headline: says the most pressing thing, and never claims up to date with gaps", () => {
  const s = (category: string, state: "up_to_date" | "due_soon" | "past_due" | "no_due_date" | "reported_only" | "declined", due: string | null = null) => ({ category, state, due });
  const ok = s("Lyme", "up_to_date", "2027-04-03");
  assert.equal(headline("Biscuit", [ok, s("Rabies", "reported_only"), s("DHPP", "reported_only")]), "Biscuit's record is missing dates for two vaccines");
  assert.equal(headline("Biscuit", [ok, s("Rabies", "past_due", "2026-10-01"), s("DHPP", "reported_only")]), "Biscuit's Rabies vaccine was due Oct 1, 2026");
  assert.equal(headline("Biscuit", [ok, s("Influenza", "declined")]), "Biscuit is up to date on every vaccine on file");
  assert.equal(headline("Biscuit", [ok, s("Bordetella", "no_due_date")]), "Nothing on file is due soon for Biscuit");
  assert.equal(headline("Biscuit", []), "Biscuit's medical record");
});
