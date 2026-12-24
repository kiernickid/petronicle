import { formatDate } from "./dates.ts";
import type { VaccineStatus } from "./vaccines.ts";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const count = (n: number) => WORDS[n] ?? String(n);

/** One sentence on where a pet's vaccines stand. It claims no more than the records support. */
export function headline(name: string, statuses: Pick<VaccineStatus, "category" | "state" | "due">[]): string {
  const of = (state: VaccineStatus["state"]) => statuses.filter((s) => s.state === state);
  const [overdue, soon, undated] = [of("past_due"), of("due_soon"), of("reported_only")];

  if (overdue.length === 1) return `${name}'s ${overdue[0]!.category} vaccine was due ${formatDate(overdue[0]!.due!)}`;
  if (overdue.length > 1) return `${name} has ${count(overdue.length)} vaccines past their due dates`;
  if (soon.length === 1) return `${name}'s ${soon[0]!.category} booster is due ${formatDate(soon[0]!.due!)}`;
  if (soon.length > 1) return `${name} has ${count(soon.length)} boosters due in the next 30 days`;
  if (undated.length === 1) return `${name}'s record is missing a date for ${undated[0]!.category}`;
  if (undated.length > 1) return `${name}'s record is missing dates for ${count(undated.length)} vaccines`;

  const kept = statuses.filter((s) => s.state !== "declined");
  if (kept.length === 0) return `${name}'s medical record`;
  if (kept.every((s) => s.state === "up_to_date")) return `${name} is up to date on every vaccine on file`;
  return `Nothing on file is due soon for ${name}`;
}
