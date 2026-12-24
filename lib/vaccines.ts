import { addMonths, daysBetween } from "./dates.ts";
import { vaccineCategories, type Fact } from "./match.ts";

export type VaccineStatus<T extends Fact = Fact> = {
  category: string;
  state: "up_to_date" | "due_soon" | "past_due" | "no_due_date" | "reported_only" | "declined";
  lastGiven: string | null;
  due: string | null;
  /** True when the due date was worked out from the vaccine's stated duration. */
  dueCalculated: boolean;
  /** Latest date a clinic listed it as current without saying when it was given. */
  reportedOn: string | null;
  /** Every dated dose, oldest first, with the date it lasts until when the record supports one. */
  doses: { date: string; until: string | null }[];
  /** The entry the status is based on. */
  record: T;
  /** Every entry that mentions it. */
  records: T[];
};

function latest<T extends Fact>(facts: T[]): T | undefined {
  return facts.reduce<T | undefined>((a, b) => (!a || (b.occurred_on ?? "") > (a.occurred_on ?? "") ? b : a), undefined);
}

function dueDate(fact: Fact): { due: string | null; calculated: boolean } {
  if (fact.details.next_due) return { due: fact.details.next_due, calculated: false };
  const months = Number(fact.details.duration_months);
  if (fact.occurred_on && months > 0) return { due: addMonths(fact.occurred_on, months), calculated: true };
  return { due: null, calculated: false };
}

/** Summarizes only what the records say. It never assumes a schedule the paperwork doesn't state. */
export function vaccineStatuses<T extends Fact>(records: T[], today: string): VaccineStatus<T>[] {
  const byCategory = new Map<string, T[]>();
  for (const record of records.filter((r) => r.kind === "vaccine")) {
    for (const category of vaccineCategories(record.title)) {
      byCategory.set(category, [...(byCategory.get(category) ?? []), record]);
    }
  }

  return [...byCategory]
    .map(([category, facts]): VaccineStatus<T> => {
      const allGiven = facts.filter((f) => f.details.status === "given");
      const given = latest(allGiven);
      const reported = latest(facts.filter((f) => f.details.status === "reported_current"));
      const base = {
        category,
        lastGiven: given?.occurred_on ?? null,
        reportedOn: reported?.occurred_on ?? null,
        doses: allGiven
          .flatMap((f) => (f.occurred_on ? [{ date: f.occurred_on, until: dueDate(f).due }] : []))
          .sort((a, b) => a.date.localeCompare(b.date)),
        record: given ?? reported ?? latest(facts)!,
        records: facts,
      };

      if (!given) {
        const declined = facts.some((f) => f.details.status === "declined");
        const state = reported ? "reported_only" : declined ? "declined" : "no_due_date";
        return { ...base, state, due: null, dueCalculated: false };
      }
      const { due, calculated } = dueDate(given);
      if (!due) return { ...base, state: "no_due_date", due: null, dueCalculated: false };

      const days = daysBetween(today, due);
      return { ...base, state: days < 0 ? "past_due" : days <= 30 ? "due_soon" : "up_to_date", due, dueCalculated: calculated };
    })
    .sort((a, b) => a.category.localeCompare(b.category));
}
