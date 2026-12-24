import { FIELDS, KIND_LABEL, type Details, type Field, type Kind } from "@/lib/fields.ts";

function Input({ field, name, value, isNew }: { field: Field; name: string; value: string; isNew: boolean }) {
  if (field.type === "select") {
    return (
      <select name={name} defaultValue={value || (isNew ? field.options?.[0]?.[0] : "")}>
        {/* A value missing from a record stays visibly missing instead of taking a default. */}
        {!isNew && !value && <option value="">Not stated</option>}
        {field.options?.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "textarea") return <textarea name={name} defaultValue={value} rows={3} />;
  return <input type={field.type} step={field.type === "number" ? "any" : undefined} name={name} defaultValue={value} />;
}

/** Editable fields for one fact. Names match readFact() in app/actions.ts. */
export function FactFields({
  kind,
  prefix = "",
  fact,
  title,
}: {
  kind: Kind;
  prefix?: string;
  fact?: { title: string; occurred_on: string | null; details: Details };
  /** Fills in the name of a new entry. */
  title?: string;
}) {
  return (
    <div className="fields">
      <label>
        {KIND_LABEL[kind].title}
        <input name={`${prefix}title`} defaultValue={fact?.title ?? title ?? (kind === "weight" ? "Weight" : "")} />
      </label>
      <label>
        {KIND_LABEL[kind].date}
        <input type="date" name={`${prefix}date`} defaultValue={fact?.occurred_on ?? ""} />
      </label>
      {FIELDS[kind].map((f) => (
        <label key={f.name} className={f.type === "textarea" ? "wide" : undefined}>
          {f.label}
          <Input field={f} name={`${prefix}d.${f.name}`} value={fact?.details[f.name] ?? ""} isNew={!fact} />
        </label>
      ))}
    </div>
  );
}
