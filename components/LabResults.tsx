import Link from "next/link";
import { formatDate } from "@/lib/dates.ts";
import { optionLabel } from "@/lib/fields.ts";
import { explainLab, explainResult, LAB_GROUPS, type LabGroup } from "@/lib/glossary.ts";
import { earlier } from "@/lib/overview.ts";
import { BAND, labRange, rangeText, reading } from "@/lib/ranges.ts";
import type { RecordRow } from "@/lib/store.ts";

const outside = (lab: RecordRow) => reading(lab.details).tone === "bad";

export function labSummary(labs: RecordRow[]): string {
  const tones = labs.map((l) => reading(l.details));
  const bad = tones.filter((t) => t.tone === "bad").length;
  const pending = tones.filter((t) => t.text === "Pending").length;
  const tests = `${labs.length} test${labs.length === 1 ? "" : "s"}`;
  if (bad === 0 && pending === 0) {
    // Results the lab gave no range for can't be called normal.
    const clear = tones.every((t) => t.text !== "No range given");
    return clear ? `${tests}, ${labs.length === 1 ? "normal" : "all normal"}` : `${tests}, none flagged`;
  }
  return [tests, bad > 0 && `${bad} out of range`, pending > 0 && `${pending} pending`].filter(Boolean).join(", ");
}

function LabRow({ lab, history, open = false }: { lab: RecordRow; history: RecordRow[]; open?: boolean }) {
  const { result, unit, flag, note } = lab.details;
  const range = labRange(lab.details);
  const info = explainLab(lab.title);
  const { text, tone } = reading(lab.details);
  const meaning = info && explainResult(info, result, range?.state ?? null);
  const source = lab.sources[0];
  const before = earlier(lab, history);

  return (
    <details className="lab" open={open}>
      <summary>
        <span className="lab-name">
          <b>{lab.title}</b>
          {info && <span className="muted small">{info.short}</span>}
        </span>
        <span className="lab-result">{result ? `${result} ${unit ?? ""}`.trim() : optionLabel("lab", "flag", flag)}</span>
        <span className="lab-range">
          {range && (
            <>
              <span className="range-bar" aria-hidden="true">
                <i className="band" style={{ left: `${BAND.from}%`, width: `${BAND.to - BAND.from}%` }} />
                <i className={`mark ${range.state === "inside" ? "" : "out"}`} style={{ left: `${range.position}%` }} />
              </span>
              <span className="muted small">{rangeText(range)}</span>
            </>
          )}
        </span>
        <span className={`lab-reading ${tone}`}>{text}</span>
      </summary>
      <div className="explain">
        {info ? (
          <p>
            {info.full && !lab.title.toLowerCase().includes(info.full.toLowerCase()) && <b>{info.full}. </b>}
            {info.what}
          </p>
        ) : (
           <p>There's no explanation for this test yet. Your vet can tell you what it checks.</p>
        )}
        {meaning && <p>{meaning}</p>}
        {note && <p>Note on the record: {note}</p>}
        {before.length > 0 && (
          <p>
            Earlier results:{" "}
            {before.map((r, i) => (
              <span key={r.id}>
                {i > 0 && ", "}
                <Link href={`/records/${r.id}`}>
                  {`${r.details.result ?? "no result"} ${r.details.result ? (r.details.unit ?? "") : ""}`.trim()}
                </Link>
                {r.occurred_on && ` on ${formatDate(r.occurred_on)}`}
              </span>
            ))}
          </p>
        )}
        <p className="muted small">
          {lab.occurred_on && `Tested ${formatDate(lab.occurred_on)}. `}
          {source && (
            <>
              <a href={`/documents/${source.document_id}/file#page=${source.page}`} target="_blank">
                See the record
              </a>{" "}
            </>
          )}
          <Link href={`/records/${lab.id}`}>Edit</Link>
        </p>
      </div>
    </details>
  );
}

/**
 * Lab results sorted by what they check. Anything out of range comes first, already open.
 * Pass every lab entry as `history` to list a test's earlier results under it.
 */
export function LabResults({ labs, history = [] }: { labs: RecordRow[]; history?: RecordRow[] }) {
  const flagged = labs.filter(outside);
  const rest = labs.filter((l) => !flagged.includes(l));
  const groups = (Object.keys(LAB_GROUPS) as LabGroup[]).flatMap((key) => {
    const members = rest.filter((l) => (explainLab(l.title)?.group ?? "other") === key);
    return members.length ? [{ key, ...LAB_GROUPS[key], members }] : [];
  });

  return (
    <div className="labs">
      {flagged.length > 0 && (
        <div className="lab-flagged">
          {flagged.map((l) => (
            <LabRow key={l.id} lab={l} history={history} open={flagged.length <= 3} />
          ))}
        </div>
      )}
      {groups.map((g) => (
        <details key={g.key} className="lab-group">
          <summary>
            <span>
              <b>{g.title}</b>
              {g.about && <span className="muted">{g.about}</span>}
            </span>
            <span className="muted">{labSummary(g.members)}</span>
          </summary>
          {g.members.map((l) => (
            <LabRow key={l.id} lab={l} history={history} />
          ))}
        </details>
      ))}
    </div>
  );
}
