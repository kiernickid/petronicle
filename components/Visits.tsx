import Link from "next/link";
import { LabResults, labSummary } from "@/components/LabResults.tsx";
import { formatDate } from "@/lib/dates.ts";
import { KIND_LABEL, optionLabel, type Kind } from "@/lib/fields.ts";
import { plural } from "@/lib/overview.ts";
import type { RecordRow } from "@/lib/store.ts";

/** Every visit, newest first, with whatever else was recorded that day. */
export function Visits({ records }: { records: RecordRow[] }) {
  const days = [...Map.groupBy(records, (r) => r.occurred_on)].flatMap(([date, items]) => {
    if (!items.some((r) => r.kind === "visit")) return [];
    // Undated entries aren't from the same day, so they don't belong to an undated visit.
    return [{ date, items: date ? items : items.filter((r) => r.kind === "visit") }];
  });
  return (
    <div>
      {days.map(({ date, items }) => (
        <Day key={date ?? "undated"} date={date} items={items} />
      ))}
    </div>
  );
}

function Entry({ record }: { record: RecordRow }) {
  return (
    <Link className="plain-link" href={`/records/${record.id}`}>
      {record.title}
    </Link>
  );
}

function Day({ date, items }: { date: string | null; items: RecordRow[] }) {
  const of = (kind: Kind) => items.filter((r) => r.kind === kind);
  const given = of("vaccine").filter((r) => r.details.status === "given").length;
  const labs = of("lab");
  const notes = [
    given > 0 && `${plural(given, "vaccine")} given`,
    labs.length > 0 && labSummary(labs),
    ...of("weight").map((r) => `${r.details.value} ${r.details.unit ?? ""}`.trim()),
  ].filter(Boolean);

  return (
    <details className="day">
      <summary className="day-row">
        <span className="muted">{date ? formatDate(date) : "Date not stated"}</span>
        <span>
          {of("visit").map((v) => (
            <span key={v.id} className="visit">
              <strong>{v.title}</strong>
              {v.details.summary && <span className="summary">{v.details.summary}</span>}
            </span>
          ))}
          <span className="small">{notes.join(" · ")}</span>
        </span>
        <span className="toggle" />
      </summary>
      <DayDetails items={items} />
    </details>
  );
}

function DayDetails({ items }: { items: RecordRow[] }) {
  const of = (kind: Kind) => items.filter((r) => r.kind === kind);
  const labs = of("lab");
  const sources = [...new Map(items.flatMap((r) => r.sources).map((s) => [s.document_id, s])).values()];

  return (
    <div className="day-details">
      {(["vaccine", "medication", "problem"] as const).map((kind) => {
        const group = of(kind);
        if (group.length === 0) return null;
        return (
          <Part key={kind} label={group.length === 1 ? KIND_LABEL[kind].one : KIND_LABEL[kind].many}>
            <ul className="plain tight">
              {group.map((r) => (
                <li key={r.id}>
                  <Entry record={r} /> <Outcome record={r} />
                </li>
              ))}
            </ul>
          </Part>
        );
      })}
      {of("weight").length > 0 && (
        <Part label="Weight">
          {of("weight").map((r) => (
            <div key={r.id}>
              <Link className="plain-link" href={`/records/${r.id}`}>
                {r.details.value} {r.details.unit}
              </Link>
            </div>
          ))}
        </Part>
      )}
      {labs.length > 0 && (
        <Part label="Lab results">
          <details>
            <summary>{labSummary(labs)}</summary>
            <LabResults labs={labs} />
          </details>
        </Part>
      )}
      {of("visit").map((v) => (
        <Part key={v.id} label="Visit">
          <p>
            {[v.details.clinic, v.details.vet].filter(Boolean).join(", ")}{" "}
            <Link href={`/records/${v.id}`}>Edit visit</Link>
          </p>
          {(v.details.findings || v.details.plan) && (
            <details>
              <summary>Exam findings and plan</summary>
              {v.details.findings && <p className="pre">{v.details.findings}</p>}
              {v.details.plan && <p className="pre">{v.details.plan}</p>}
            </details>
          )}
        </Part>
      ))}
      {sources.length > 0 && (
        <Part label="Original">
          {sources.map((s) => (
            <div key={s.document_id}>
              <a href={`/documents/${s.document_id}/file`} target="_blank">
                {s.filename}
              </a>
            </div>
          ))}
        </Part>
      )}
    </div>
  );
}

function Part({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="part">
      <h3>{label}</h3>
      <div>{children}</div>
    </div>
  );
}

function Outcome({ record: { kind, details: d } }: { record: RecordRow }) {
  if (!d.status || d.status === "unknown") return null;
  return <span className="muted">{optionLabel(kind, "status", d.status).toLowerCase()}</span>;
}
