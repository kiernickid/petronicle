import { z } from "zod";
import { addMonths, cleanDate } from "./dates.ts";
import { FIELDS, KINDS, type Details, type Kind } from "./fields.ts";

// What Claude is asked to return for a document. Every field is required, and "the document
// doesn't say" is an explicit empty string (or null for numbers) rather than a guess. Facts
// share one flat shape because the API rejects larger schemas as too complex; toCandidates()
// checks what the shape alone can't guarantee.
const text = z.string().describe("Empty if not stated");
const STATUSES = [
  "given", "reported_current", "declined",
  "normal", "abnormal", "pending",
  "current", "past", "recommended",
  "active", "resolved",
  "unknown",
] as const;
const DETAILS = [
  "clinic", "vet", "summary", "findings", "plan",
  "value", "unit",
  "product", "next_due", "duration_months",
  "result", "ref_low", "ref_high", "panel", "note",
  "purpose", "dose",
] as const;

export const ExtractionSchema = z.object({
  is_pet_medical_record: z.boolean(),
  document_summary: z.string().describe("One plain sentence saying what this document is"),
  patient: z.object({
    name: text,
    species: z.enum(["dog", "cat", "other", "unknown"]),
    breed: text,
    color: text,
    sex: text,
    microchip: text,
    birth_date: z.string().describe("YYYY-MM-DD, or empty if not stated"),
    age_years: z.number().int().nullable(),
    age_months: z.number().int().nullable().describe("Months beyond the whole years"),
    age_as_of: z
      .string()
      .describe("When an age is stated, the date it was true: the date the document was printed or issued. YYYY-MM-DD, or empty"),
  }),
  facts: z.array(
    z.object({
      kind: z.enum(KINDS),
      title: z.string(),
      date: z.string().describe("YYYY-MM-DD, or empty if the full date is not stated"),
      status: z.enum(STATUSES),
      details: z.array(z.object({ field: z.enum(DETAILS), value: z.string() })),
      page: z.number().int().describe("1-based page where this appears"),
      quote: z.string().describe("Short verbatim excerpt that supports this, at most 200 characters"),
    }),
  ),
  open_questions: z.array(
    z.object({
      topic: z.string().describe("What is missing, in two to four words, such as: Bloodwork report"),
      message: z.string(),
      needs: z.enum(["document", "answer"]).describe("Whether another document or just the owner's answer would settle it"),
      page: z.number().int().nullable(),
    }),
  ),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

/** A fact read from a document that the owner has not confirmed yet. */
export type Candidate = {
  kind: Kind;
  title: string;
  occurred_on: string | null;
  details: Details;
  page: number;
  quote: string;
};

/** Returns the value if it is valid for the field, otherwise null so it shows as not stated. */
function cleanValue(kind: Kind, name: string, raw: string): string | null {
  const field = FIELDS[kind].find((f) => f.name === name);
  const value = raw.trim();
  if (!field || !value) return null;
  switch (field.type) {
    case "date":
      return cleanDate(value);
    case "number":
      return Number(value) > 0 ? String(Number(value)) : null;
    case "select":
      return field.options?.find(([v]) => v === value.toLowerCase())?.[0] ?? null;
    default:
      return value;
  }
}

export function toCandidates(x: Extraction): Candidate[] {
  const facts = x.facts.map((fact): Candidate => {
    const details: Details = {};
    const statusField = fact.kind === "lab" ? "flag" : "status";
    for (const { field, value } of [{ field: statusField, value: fact.status }, ...fact.details]) {
      const clean = cleanValue(fact.kind, field, value);
      if (clean !== null) details[field] ??= clean;
    }
    return {
      kind: fact.kind,
      title: fact.title.trim(),
      occurred_on: cleanDate(fact.date),
      details,
      page: Math.max(1, fact.page),
      quote: fact.quote.slice(0, 300),
    };
  });
  return facts.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
}

/** Uses the stated birth date, or works one out from a stated age and marks it as an estimate. */
export function birthDate(p: Extraction["patient"]): { date: string; estimated: boolean } | null {
  const stated = cleanDate(p.birth_date);
  if (stated) return { date: stated, estimated: false };
  const asOf = cleanDate(p.age_as_of);
  if (!asOf || (p.age_years === null && p.age_months === null)) return null;
  return { date: addMonths(asOf, -((p.age_years ?? 0) * 12 + (p.age_months ?? 0))), estimated: true };
}
