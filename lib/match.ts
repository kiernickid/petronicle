import { daysBetween } from "./dates.ts";
import type { Details, Kind } from "./fields.ts";

export type Fact = { kind: Kind; title: string; occurred_on: string | null; details: Details };
export type Match<T> = { type: "new" } | { type: "duplicate"; record: T } | { type: "updates"; record: T };

/** Reduces a name to its meaningful words, so "Heartworm Antigen®" and "heartworm test" match. */
export function normalize(s: string): string {
  const plain = s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
  const core = plain
    .replace(/\b(vaccine|vaccination|antigen|test|spp|canine|feline)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return core || plain;
}

const VACCINES: [category: string, pattern: RegExp][] = [
  ["Rabies", /rabies|imrab/i],
  ["DHPP", /\bd(a|h|a2)?l?pp|(?<!feline )(distemper|parvo)/i],
  ["FVRCP", /fvrcp|panleuk|rhinotrach|calici|feline (distemper|parvo)/i],
  ["Leptospirosis", /lepto|\bdhlpp|\bl4\b/i],
  ["Lyme", /lyme|borrelia/i],
  ["Bordetella", /bordetella|kennel cough/i],
  ["Influenza", /\binfluenza|\bciv\b|\bflu\b/i],
  ["FeLV", /felv|feline leuk/i],
];

/** The known vaccines named in a piece of text. */
export function mentionedVaccines(text: string): string[] {
  return VACCINES.filter(([, pattern]) => pattern.test(text)).map(([category]) => category);
}

/** What a vaccine protects against. Combination shots return several categories. */
export function vaccineCategories(name: string): string[] {
  const found = mentionedVaccines(name);
  return found.length ? found : [name.trim()];
}

export function toPounds(details: Details): number | null {
  const value = Number(details.value);
  if (!details.value || !details.unit || !Number.isFinite(value)) return null;
  return details.unit === "kg" ? value * 2.20462 : value;
}

const same = (a: string | undefined, b: string | undefined) => normalize(a ?? "") === normalize(b ?? "");
const compatible = (a: string | undefined, b: string | undefined) => !a || !b || same(a, b);
const isPending = (f: Fact) => f.details.flag === "pending";

function daysApart(a: Fact, b: Fact): number | null {
  return a.occurred_on && b.occurred_on ? daysBetween(a.occurred_on, b.occurred_on) : null;
}

function isDuplicate(fact: Fact, existing: Fact): boolean {
  const gap = daysApart(existing, fact);
  const sameDate = fact.occurred_on === existing.occurred_on;
  switch (fact.kind) {
    case "visit":
      return sameDate && fact.occurred_on !== null && compatible(fact.details.clinic, existing.details.clinic);
    case "weight": {
      const [a, b] = [toPounds(fact.details), toPounds(existing.details)];
      return sameDate && a !== null && b !== null && Math.abs(a - b) < 0.15;
    }
    case "vaccine":
      return (
        sameDate &&
        fact.details.status === existing.details.status &&
        vaccineCategories(fact.title).join() === vaccineCategories(existing.title).join()
      );
    case "lab":
      if (!same(fact.title, existing.title)) return false;
      if (isPending(fact)) {
        // An older "pending" note adds nothing once a result (or the same note) is on file.
        return isPending(existing) ? sameDate : gap !== null && gap <= 1 && gap >= -60;
      }
      // Clinics and labs often print collection and result dates a day or so apart.
      return same(fact.details.result, existing.details.result) && (sameDate || (gap !== null && Math.abs(gap) <= 3));
    case "medication":
      return (
        same(fact.title, existing.title) &&
        fact.details.status === existing.details.status &&
        compatible(fact.details.dose, existing.details.dose)
      );
    case "problem":
      return (
        same(fact.title, existing.title) && (sameDate || fact.occurred_on === null || existing.occurred_on === null)
      );
  }
}

/** Decides whether a fact is new, already on file, or the result a pending lab was waiting for. */
export function match<T extends Fact>(fact: Fact, existing: T[]): Match<T> {
  const sameKind = existing.filter((e) => e.kind === fact.kind);
  const duplicate = sameKind.find((e) => isDuplicate(fact, e));
  if (duplicate) return { type: "duplicate", record: duplicate };

  if (fact.kind === "lab" && !isPending(fact)) {
    const waiting = sameKind.find((e) => {
      const gap = daysApart(e, fact);
      return isPending(e) && same(e.title, fact.title) && gap !== null && gap >= -1 && gap <= 60;
    });
    if (waiting) return { type: "updates", record: waiting };
  }
  return { type: "new" };
}
