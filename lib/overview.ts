import { formatDate } from "./dates.ts";
import type { Kind } from "./fields.ts";
import { normalize, toPounds, type Fact } from "./match.ts";
import { labRange, rangeText, reading } from "./ranges.ts";
import type { VaccineStatus } from "./vaccines.ts";

/** The pages under a pet, in the order their tiles appear. */
export const SECTIONS = {
  visits: "Visits",
  vaccines: "Vaccines",
  labs: "Lab results",
  medications: "Medications",
  conditions: "Conditions",
  weight: "Weight",
  files: "Original files",
} as const;
export type Section = keyof typeof SECTIONS;

export const SECTION_OF: Record<Kind, Section> = {
  visit: "visits",
  vaccine: "vaccines",
  lab: "labs",
  medication: "medications",
  problem: "conditions",
  weight: "weight",
};

export type Tile = { section: Section; fact: string; detail: string; tone?: "bad" | "warn" };
export type Alert = { section: Section; title: string; detail: string; action: string };

type Status = Pick<VaccineStatus, "category" | "state" | "due">;

export const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

/** Keeps the most recent entry for each name. Records arrive newest first. */
export function latestByName<T extends Fact>(records: T[], kind: Kind): T[] {
  const seen = new Map<string, T>();
  for (const r of records.filter((r) => r.kind === kind)) {
    const key = normalize(r.title);
    if (!seen.has(key)) seen.set(key, r);
  }
  return [...seen.values()];
}

/** The other entries with the same name, so nothing on file is hidden behind the latest one. */
export function earlier<T extends Fact & { id: string }>(record: T, records: T[]): T[] {
  const name = normalize(record.title);
  return records.filter((r) => r.kind === record.kind && r.id !== record.id && normalize(r.title) === name);
}

/** Dated weights, oldest first, in the unit of the latest one. */
export function weightTrend(records: Fact[]) {
  const weights = records.filter((r) => r.kind === "weight" && r.occurred_on && toPounds(r.details) !== null).reverse();
  const latest = weights.at(-1);
  if (!latest) return null;
  const unit = latest.details.unit === "kg" ? "kg" : "lb";
  const points = weights.map((r) => {
    const pounds = toPounds(r.details)!;
    return { date: r.occurred_on!, value: Math.round((unit === "kg" ? pounds / 2.20462 : pounds) * 10) / 10 };
  });
  const previous = points.at(-2);
  const change = previous ? Math.round((points.at(-1)!.value - previous.value) * 10) / 10 : 0;
  const moved = change === 0 ? "No change" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${unit}`;
  return {
    unit,
    points,
    latest: `${latest.details.value} ${unit}`,
    change: previous ? `${moved} since ${formatDate(previous.date)}` : formatDate(latest.occurred_on!),
  };
}

/** Things to raise with a vet: vaccines at or past their due date, and lab results out of range. */
export function buildAlerts(records: Fact[], vaccines: Status[]): Alert[] {
  const alerts: Alert[] = [];
  for (const v of vaccines) {
    if (v.state !== "past_due" && v.state !== "due_soon") continue;
    alerts.push({
      section: "vaccines",
      title: `${v.category} vaccine ${v.state === "past_due" ? "was" : "is"} due ${formatDate(v.due!)}`,
      detail: "Based on the dates in the records. Ask your vet about the next dose.",
      action: "See vaccines",
    });
  }

  const outside = latestByName(records, "lab").filter((l) => reading(l.details).tone === "bad");
  if (outside.length > 2) {
    alerts.push({
      section: "labs",
      title: `${outside.length} lab results are out of range`,
      detail: outside.map((l) => l.title).join(", "),
      action: "See results",
    });
  } else {
    for (const lab of outside) {
      const range = labRange(lab.details);
      const said = reading(lab.details).text;
      const result = lab.details.result && `${lab.details.result} ${lab.details.unit ?? ""}`.trim();
      const when = lab.occurred_on && `on ${formatDate(lab.occurred_on)}`;
      const measured = [result, when].filter(Boolean).join(" ");
      alerts.push({
        section: "labs",
        title: `${lab.title}: ${said.toLowerCase()}`,
        detail: [measured, range && `The lab's range is ${rangeText(range)}`].filter(Boolean).join(". ") + ".",
        action: "See result",
      });
    }
  }
  return alerts;
}

/** One line on what each page holds. */
export function buildTiles(records: Fact[], vaccines: Status[], files: { created_at: Date }[]): Tile[] {
  const none = (section: Section): Tile => ({ section, fact: "None yet", detail: "Add a record to start" });

  const visits = records.filter((r) => r.kind === "visit");
  const lastVisit = visits[0];

  const kept = vaccines.filter((v) => v.state !== "declined");
  const count = (state: Status["state"]) => vaccines.filter((v) => v.state === state).length;
  const next = vaccines
    .filter((v) => v.due && (v.state === "up_to_date" || v.state === "due_soon"))
    .sort((a, b) => a.due!.localeCompare(b.due!))[0];
  const standing: Pick<Tile, "fact" | "tone"> =
    count("past_due") > 0
      ? { fact: `${count("past_due")} past due`, tone: "bad" }
      : count("due_soon") > 0
        ? { fact: `${count("due_soon")} due soon`, tone: "warn" }
        : count("reported_only") > 0
          ? { fact: `${count("reported_only")} missing a date`, tone: "warn" }
          : kept.length > 0 && kept.every((v) => v.state === "up_to_date")
            ? { fact: "Up to date" }
            : { fact: `${vaccines.length} on file` };

  const labs = latestByName(records, "lab");
  const outside = labs.filter((l) => reading(l.details).tone === "bad").length;
  const pending = labs.filter((l) => l.details.flag === "pending").length;
  const lastLab = labs.map((l) => l.occurred_on ?? "").sort().at(-1);

  const medications = latestByName(records, "medication");
  const taking = medications.filter((m) => m.details.status === "current");
  const suggested = medications.filter((m) => m.details.status === "recommended").length;

  const conditions = latestByName(records, "problem");
  const active = conditions.filter((c) => c.details.status === "active");
  const weight = weightTrend(records);

  return [
    lastVisit
      ? {
          section: "visits",
          fact: plural(visits.length, "visit"),
          detail: `${lastVisit.occurred_on ? `Last on ${formatDate(lastVisit.occurred_on)}` : "Latest"}: ${lastVisit.title}`,
        }
      : none("visits"),
    vaccines.length > 0
      ? {
          section: "vaccines",
          ...standing,
          detail: next ? `Next due: ${next.category}, ${formatDate(next.due!)}` : `${plural(vaccines.length, "vaccine")} on file`,
        }
      : none("vaccines"),
    labs.length > 0
      ? {
          section: "labs",
          ...(outside > 0
            ? { fact: `${outside} out of range`, tone: "bad" as const }
            : pending > 0
              ? { fact: `${pending} pending`, tone: "warn" as const }
              : { fact: "None out of range" }),
          detail: `${plural(labs.length, "test")}${lastLab ? `, latest ${formatDate(lastLab)}` : ""}`,
        }
      : none("labs"),
    medications.length > 0
      ? {
          section: "medications",
          fact: taking.length === 1 ? taking[0]!.title : taking.length > 1 ? `${taking.length} taking now` : "None listed as current",
          detail: [taking.length === 1 && "Taking now", suggested > 0 && `${suggested} suggested by vet`].filter(Boolean).join(", "),
        }
      : none("medications"),
    conditions.length > 0
      ? {
          section: "conditions",
          fact: active.length > 0 ? `${active.length} active` : "None active",
          detail: active[0] ? `Latest: ${active[0].title}` : `${conditions.length} on file`,
        }
      : none("conditions"),
    weight ? { section: "weight", fact: weight.latest, detail: weight.change } : none("weight"),
    files.length > 0
      ? {
          section: "files",
          fact: plural(files.length, "file"),
          detail: `Last added ${files
            .map((f) => f.created_at)
            .reduce((a, b) => (a > b ? a : b))
            .toLocaleDateString("en-US", { dateStyle: "medium" })}`,
        }
      : none("files"),
  ];
}
