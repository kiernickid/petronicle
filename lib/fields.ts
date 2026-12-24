export const KINDS = ["visit", "weight", "vaccine", "lab", "medication", "problem"] as const;
export type Kind = (typeof KINDS)[number];

/** Kind-specific values, stored as text. A missing key means "not stated". */
export type Details = Record<string, string>;

export type Field = {
  name: string;
  label: string;
  type: "text" | "textarea" | "date" | "number" | "select";
  options?: [value: string, label: string][];
};

export const KIND_LABEL: Record<Kind, { one: string; many: string; title: string; date: string }> = {
  visit: { one: "Visit", many: "Visits", title: "Reason", date: "Date" },
  weight: { one: "Weight", many: "Weights", title: "Label", date: "Date" },
  vaccine: { one: "Vaccine", many: "Vaccines", title: "Vaccine", date: "Date" },
  lab: { one: "Lab result", many: "Lab results", title: "Test", date: "Date" },
  medication: { one: "Medication", many: "Medications", title: "Name", date: "As of" },
  problem: { one: "Condition", many: "Conditions", title: "Condition", date: "Noted on" },
};

export const FIELDS: Record<Kind, Field[]> = {
  visit: [
    { name: "clinic", label: "Clinic", type: "text" },
    { name: "vet", label: "Vet", type: "text" },
    { name: "summary", label: "Summary", type: "textarea" },
    { name: "findings", label: "Exam findings", type: "textarea" },
    { name: "plan", label: "Plan", type: "textarea" },
  ],
  weight: [
    { name: "value", label: "Weight", type: "number" },
    { name: "unit", label: "Unit", type: "select", options: [["lb", "lb"], ["kg", "kg"]] },
  ],
  vaccine: [
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [["given", "Given"], ["reported_current", "Reported current"], ["declined", "Declined"]],
    },
    { name: "next_due", label: "Next due", type: "date" },
    { name: "duration_months", label: "Lasts (months)", type: "number" },
    { name: "product", label: "Product", type: "text" },
  ],
  lab: [
    { name: "result", label: "Result", type: "text" },
    {
      name: "flag",
      label: "Reading",
      type: "select",
      options: [["normal", "Normal"], ["abnormal", "Abnormal"], ["pending", "Pending"], ["unknown", "Not stated"]],
    },
    { name: "unit", label: "Unit", type: "text" },
    { name: "ref_low", label: "Range low", type: "text" },
    { name: "ref_high", label: "Range high", type: "text" },
    { name: "panel", label: "Panel", type: "text" },
    { name: "note", label: "Note", type: "text" },
  ],
  medication: [
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [
        ["current", "Taking now"],
        ["recommended", "Suggested by vet"],
        ["past", "Finished"],
        ["unknown", "Not stated"],
      ],
    },
    { name: "purpose", label: "For", type: "text" },
    { name: "dose", label: "Dose", type: "text" },
  ],
  problem: [
    {
      name: "status",
      label: "Status",
      type: "select",
      options: [["active", "Active"], ["resolved", "Resolved"], ["unknown", "Not stated"]],
    },
    { name: "note", label: "Note", type: "text" },
  ],
};

export function optionLabel(kind: Kind, field: string, value: string | undefined): string {
  const options = FIELDS[kind].find((f) => f.name === field)?.options;
  return options?.find(([v]) => v === value)?.[1] ?? value ?? "";
}
