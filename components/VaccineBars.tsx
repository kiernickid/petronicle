import Link from "next/link";
import { addMonths, daysBetween, formatDate } from "@/lib/dates.ts";
import { optionLabel } from "@/lib/fields.ts";
import { explainVaccine } from "@/lib/glossary.ts";
import type { RecordRow } from "@/lib/store.ts";
import type { VaccineStatus } from "@/lib/vaccines.ts";

type Status = VaccineStatus<RecordRow>;

const TONE: Partial<Record<Status["state"], string>> = { due_soon: "warn", past_due: "bad", reported_only: "warn" };

function statusText(s: Status): string {
  switch (s.state) {
    case "up_to_date":
      return `Until ${formatDate(s.due!)}`;
    case "due_soon":
      return `Due ${formatDate(s.due!)}`;
    case "past_due":
      return `Was due ${formatDate(s.due!)}`;
    case "reported_only":
      return "Current, date missing";
    case "declined":
      return s.record.occurred_on ? `Declined ${formatDate(s.record.occurred_on)}` : "Declined";
    case "no_due_date":
      return s.lastGiven ? `Given ${formatDate(s.lastGiven)}, no due date` : "No date on file";
  }
}

/** Year starts, or January and July when the range is short, skipping any too close to "Today". */
function ticks(from: string, to: string, today: string): { date: string; label: string }[] {
  const span = daysBetween(from, to);
  const months = span > 1100 ? [1] : [1, 7];
  const out: { date: string; label: string }[] = [];
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    for (const month of months) {
      const date = `${year}-0${month}-01`;
      const clear = (other: string, share: number) => Math.abs(daysBetween(date, other)) > span * share;
      if (date <= from || date >= to || !clear(today, 0.12) || !clear(from, 0.05) || !clear(to, 0.05)) continue;
      out.push({ date, label: months.length === 1 ? String(year) : `${month === 1 ? "Jan" : "Jul"} ${year}` });
    }
  }
  return out;
}

function Explanation({ status: s, petId }: { status: Status; petId: string }) {
  const info = explainVaccine(s.category);
  return (
    <div className="explain">
      {info ? (
        <>
          <p>
            {info.what} {info.why}
          </p>
          <p>{info.who}</p>
        </>
      ) : (
        <p>There's no explanation for this vaccine yet. Your vet can tell you what it's for.</p>
      )}
      <p className="muted small">
        {s.state === "reported_only" && (
          <>
            The clinic says it's current but gives no date.{" "}
            <Link href={`/pets/${petId}/add?kind=vaccine&title=${encodeURIComponent(s.category)}`}>Add the date</Link>{" "}
          </>
        )}
        On file:{" "}
        {s.records.map((r, i) => (
          <span key={r.id}>
            {i > 0 && ", "}
            <Link href={`/records/${r.id}`}>
              {`${optionLabel("vaccine", "status", r.details.status) || "Entry"} ${r.occurred_on ? formatDate(r.occurred_on) : ""}`.trim()}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}

/** One row per vaccine on a shared time axis: a dot for each dose and a bar for how long it lasts. */
export function VaccineBars({ statuses, today, petId }: { statuses: Status[]; today: string; petId: string }) {
  const dates = statuses.flatMap((s) => [
    ...s.doses.flatMap((d) => [d.date, d.until]),
    s.doses.length ? null : s.record.occurred_on,
  ]);
  const all = [today, ...dates.filter((d) => d !== null)].sort();
  const from = addMonths(all[0]!, -1);
  const to = addMonths(all.at(-1)!, 1);
  const at = (date: string) => `${((daysBetween(from, date) / daysBetween(from, to)) * 100).toFixed(2)}%`;
  const width = (a: string, b: string) => `${((Math.max(0, daysBetween(a, b)) / daysBetween(from, to)) * 100).toFixed(2)}%`;

  return (
    <div className="bars" style={{ "--today": at(today) } as React.CSSProperties}>
      <div className="bar-row axis" aria-hidden="true">
        <div className="track">
          {ticks(from, to, today).map((t) => (
            <span key={t.date} style={{ left: at(t.date) }}>
              {t.label}
            </span>
          ))}
          <span className="now" style={{ left: at(today) }}>
            Today
          </span>
        </div>
      </div>
      {statuses.map((s) => (
        <details key={s.category} className="vaccine">
          <summary className="bar-row">
          <b>{s.category}</b>
          <div className="track" aria-hidden="true">
            {s.doses.map((d) => (
              <span key={d.date}>
                {d.until && <i className={`bar ${d.until < today ? "over" : ""}`} style={{ left: at(d.date), width: width(d.date, d.until) }} />}
                <i className="dot" style={{ left: at(d.date) }} title={`Given ${formatDate(d.date)}`} />
              </span>
            ))}
            {s.doses.length === 0 && s.record.occurred_on && (
              <i className={`dot ${s.state === "reported_only" ? "undated" : "open"}`} style={{ left: at(s.record.occurred_on) }} />
            )}
          </div>
          <span className={`status ${TONE[s.state] ?? ""}`}>{statusText(s)}</span>
          </summary>
          <Explanation status={s} petId={petId} />
        </details>
      ))}
      <p className="key">
        {statuses.some((s) => s.doses.some((d) => d.until)) && (
          <span>
            <i className="bar" /> How long it lasts
          </span>
        )}
        {statuses.some((s) => s.state === "reported_only") && (
          <span>
            <i className="dot undated" /> Clinic said current, no date given
          </span>
        )}
        {statuses.some((s) => s.dueCalculated) && <span>End dates come from the duration on the record</span>}
      </p>
    </div>
  );
}
