import { mentionedVaccines, normalize } from "./match.ts";
import type { OpenQuestion } from "./store.ts";
import type { VaccineStatus } from "./vaccines.ts";

export type Todo = {
  title: string;
  detail: string;
  /** What settles it: a vaccine date, another document, or just an answer. */
  needs: "certificate" | "dates" | "document" | "answer";
  /** Vaccines whose date is missing. */
  vaccines: string[];
  /** The questions this covers. */
  questions: OpenQuestion[];
};

const ABOUT_VACCINES = /vaccin|immuni[sz]|booster|certificate/i;
const ABOUT_DATES = /\bdates?\b|\bcurrent\b|certificate/i;
const names = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * Turns the gaps in a pet's records into a short list. Missing vaccine dates come from the
 * records themselves, so they clear once a date is added, and the questions documents raised
 * about them are folded in rather than repeated.
 */
export function buildTodos(
  statuses: Pick<VaccineStatus, "category" | "state" | "lastGiven">[],
  questions: OpenQuestion[],
): Todo[] {
  const missing = statuses.filter((s) => s.state === "reported_only").map((s) => s.category);
  const dated = new Set(statuses.filter((s) => s.lastGiven).map((s) => s.category));
  const certificates = new Map<string, OpenQuestion[]>();
  const absorbed: OpenQuestion[] = [];
  const others = new Map<string, OpenQuestion[]>();

  for (const question of questions) {
    if (ABOUT_VACCINES.test(question.message)) {
      const mentioned = mentionedVaccines(question.message);
      const unsettled = mentioned.filter((v) => missing.includes(v));
      if (unsettled.length > 0 && /certificate/i.test(question.message)) {
        for (const v of unsettled) certificates.set(v, [...(certificates.get(v) ?? []), question]);
        continue;
      }
      if (unsettled.length > 0 || (mentioned.length === 0 && missing.length > 0)) {
        absorbed.push(question);
        continue;
      }
      // Already answered: the vaccines it asks about now have dates on file.
      const settled = mentioned.length > 0 ? mentioned.every((v) => dated.has(v)) : dated.size > 0;
      if (settled && ABOUT_DATES.test(question.message)) continue;
    }
    const key = normalize(question.topic ?? question.message);
    others.set(key, [...(others.get(key) ?? []), question]);
  }

  const todos: Todo[] = [...certificates].map(([vaccine, asked]) => ({
    title: `${vaccine} certificate`,
    detail: "The clinic lists it as current, but there's no date on file.",
    needs: "certificate",
    vaccines: [vaccine],
    questions: asked,
  }));

  const undated = missing.filter((v) => !certificates.has(v));
  if (undated.length > 0) {
    todos.push({
      title: `${names.format(undated)} ${undated.length === 1 ? "date" : "dates"}`,
      detail: "The clinic says current, but there's no date on file.",
      needs: "dates",
      vaccines: undated,
      questions: absorbed,
    });
  }

  for (const asked of others.values()) {
    const latest = asked.at(-1)!;
    todos.push({
      title: latest.topic ?? "Question from a record",
      detail: latest.message,
      needs: latest.needs ?? "answer",
      vaccines: [],
      questions: asked,
    });
  }
  return todos;
}
