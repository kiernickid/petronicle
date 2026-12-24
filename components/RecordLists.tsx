import Link from "next/link";
import { WeightChart } from "@/components/WeightChart.tsx";
import { formatDate } from "@/lib/dates.ts";
import { optionLabel } from "@/lib/fields.ts";
import { earlier, latestByName, weightTrend } from "@/lib/overview.ts";
import type { DocumentRow, RecordRow } from "@/lib/store.ts";

type Group = { title: string; items: RecordRow[] };

function Groups({ groups, records, describe }: { groups: Group[]; records: RecordRow[]; describe: (r: RecordRow) => string }) {
  return groups
    .filter((g) => g.items.length > 0)
    .map((g) => (
      <section key={g.title}>
        <h2>{g.title}</h2>
        <ul className="plain rows">
          {g.items.map((r) => {
            const before = earlier(r, records);
            const text = describe(r);
            return (
              <li key={r.id}>
                <div>
                  <h3>{r.title}</h3>
                  {text && <p>{text}</p>}
                  {before.length > 0 && (
                    <p className="muted small">
                      Also on file:{" "}
                      {before.map((b, i) => (
                        <span key={b.id}>
                          {i > 0 && ", "}
                          <Link href={`/records/${b.id}`}>{b.occurred_on ? formatDate(b.occurred_on) : "undated entry"}</Link>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
                <span className="muted">{r.occurred_on && formatDate(r.occurred_on)}</span>
                <Link href={`/records/${r.id}`} aria-label={`Edit ${r.title}`}>
                  Edit
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ));
}

/** Groups entries by status; anything without a listed status goes in the last group. */
function byStatus(items: RecordRow[], groups: [status: string, title: string][], other: string): Group[] {
  const known = groups.map(([status]) => status);
  return [
    ...groups.map(([status, title]) => ({ title, items: items.filter((r) => r.details.status === status) })),
    { title: other, items: items.filter((r) => !known.includes(r.details.status ?? "")) },
  ];
}

export function Medications({ records }: { records: RecordRow[] }) {
  const groups = byStatus(
    latestByName(records, "medication"),
    [["current", "Taking now"], ["recommended", "Suggested by vet"], ["past", "Finished"]],
    "Not stated whether it's current",
  );
  return <Groups groups={groups} records={records} describe={(r) => [r.details.purpose, r.details.dose].filter(Boolean).join(". ")} />;
}

export function Conditions({ records }: { records: RecordRow[] }) {
  const groups = byStatus(
    latestByName(records, "problem"),
    [["active", "Active"], ["resolved", "Resolved"]],
    "Not stated whether it's resolved",
  );
  return <Groups groups={groups} records={records} describe={(r) => r.details.note ?? ""} />;
}

export function Weights({ records }: { records: RecordRow[] }) {
  const trend = weightTrend(records);
  return (
    <>
      {trend && (
        <section>
          <p className="figure">{trend.latest}</p>
          <p className="muted">{trend.change}</p>
          {trend.points.length > 1 && <WeightChart points={trend.points} unit={trend.unit} />}
        </section>
      )}
      <section>
        <h2>Every weight on file</h2>
        <ul className="plain rows">
          {records
            .filter((r) => r.kind === "weight")
            .map((r) => {
              const value = `${r.details.value ?? "Not stated"} ${r.details.unit ?? ""}`.trim();
              return (
                <li key={r.id}>
                  <h3>{value}</h3>
                  <span className="muted">{r.occurred_on ? formatDate(r.occurred_on) : "Date not stated"}</span>
                  <Link href={`/records/${r.id}`} aria-label={`Edit ${value}`}>
                    Edit
                  </Link>
                </li>
              );
            })}
        </ul>
      </section>
    </>
  );
}

export function Files({ documents }: { documents: DocumentRow[] }) {
  return (
    <ul className="plain rows">
      {documents.map((d) => (
        <li key={d.id}>
          <a href={`/documents/${d.id}/file`} target="_blank">
            {d.filename}
          </a>
          <span className="muted">Added {d.created_at.toLocaleDateString("en-US", { dateStyle: "medium" })}</span>
        </li>
      ))}
    </ul>
  );
}
