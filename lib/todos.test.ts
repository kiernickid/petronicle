import assert from "node:assert/strict";
import { test } from "node:test";
import type { OpenQuestion } from "./store.ts";
import { buildTodos } from "./todos.ts";
import { vaccineStatuses } from "./vaccines.ts";

const ask = (message: string, topic: string | null = null, needs: OpenQuestion["needs"] = null): OpenQuestion => ({
  id: message,
  document_id: "d",
  page: 1,
  message,
  topic,
  needs,
});
const vaccine = (title: string, status: string, occurred_on = "2026-09-14") => ({
  kind: "vaccine" as const,
  title,
  occurred_on,
  details: { status },
});
const todos = (vaccines: ReturnType<typeof vaccine>[], questions: OpenQuestion[]) =>
  buildTodos(vaccineStatuses(vaccines, "2026-12-24"), questions);

const reported = [vaccine("Rabies", "reported_current"), vaccine("DHPP", "reported_current"), vaccine("Lyme", "reported_current")];
const asked = [
  ask("Rabies is listed as current but no vaccination date is given; do you have the rabies certificate details?"),
  ask("The attached rabies vaccination certificate images are too small to read; can you provide a clear copy?"),
  ask("DHPP is listed as current but no vaccination date or due date is given; do you know when it was last given?"),
  ask("Lyme vaccine is listed as current but no vaccination date is given; do you know when it was last given?"),
  ask("Vaccines were noted as up to date but no vaccine names or dates are listed; can you provide your vaccine records?"),
];

test("to-dos: overlapping vaccine questions become one certificate and one list of dates", () => {
  assert.deepEqual(todos(reported, asked).map((t) => [t.title, t.vaccines, t.questions.length]), [
    ["Rabies certificate", ["Rabies"], 2],
    ["DHPP and Lyme dates", ["DHPP", "Lyme"], 3],
  ]);
});

test("to-dos: a vaccine clears once it has a date", () => {
  const withRabies = [...reported, vaccine("Rabies", "given", "2025-05-01")];
  assert.deepEqual(todos(withRabies, asked).map((t) => t.title), ["DHPP and Lyme dates"]);
  const all = [...withRabies, vaccine("DHPP", "given", "2025-05-01"), vaccine("Lyme", "given", "2026-05-01")];
  assert.deepEqual(todos(all, asked), []);
});

test("to-dos: other questions are kept, and the same topic from two documents shows once", () => {
  const questions = [
    ask("Wellness bloodwork is listed as current but no results are included.", "Bloodwork report", "document"),
    ask("Do you have the results of the spring bloodwork?", "Bloodwork report", "document"),
    ask("Did you request the spray after this visit?"),
    ask("Is the Lyme antibody test result back?", "Lyme test", "document"),
  ];
  assert.deepEqual(todos(reported.slice(2), questions).map((t) => [t.title, t.needs, t.questions.length]), [
    ["Lyme date", "dates", 0],
    ["Bloodwork report", "document", 2],
    ["Question from a record", "answer", 1],
    ["Lyme test", "document", 1],
  ]);
});
