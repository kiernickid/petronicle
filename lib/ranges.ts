import type { Details } from "./fields.ts";

export type Range = {
  low: number | null;
  high: number | null;
  /** Where the result falls on a bar whose normal band runs from BAND.from to BAND.to, in percent. */
  position: number;
  state: "below" | "inside" | "above";
};

export const BAND = { from: 20, to: 80 };

/** Reads "231", "1,234", "<0.1" or "1.1 mg/dL". Counts like "2-5/HPF", "1+" and "1:40" aren't one number. */
export function numeric(text: string | undefined): number | null {
  const m = /^\s*[<>≤≥]?\s*(-?\d[\d,]*(?:\.\d+)?|\.\d+)\s*(?:[%a-zµμ(].*|x?\s?10\^?\d.*)?$/i.exec(text ?? "");
  return m ? Number(m[1]!.replaceAll(",", "")) : null;
}

/** Compares a result with the range printed beside it. Null when either isn't a plain number. */
export function labRange(d: Details): Range | null {
  const value = numeric(d.result);
  const low = numeric(d.ref_low);
  const high = numeric(d.ref_high);
  if (value === null || (low === null && high === null)) return null;

  const state = low !== null && value < low ? "below" : high !== null && value > high ? "above" : "inside";
  const floor = low ?? Math.min(0, high!);
  const width = high !== null ? high - floor : Math.abs(floor) || 1;
  if (width <= 0) return null;
  const raw = BAND.from + ((value - floor) / width) * (BAND.to - BAND.from);
  // Keep the marker on the bar, and visibly outside the band when the result is outside the range.
  const position =
    state === "below" ? Math.min(Math.max(raw, 3), BAND.from - 3)
    : state === "above" ? Math.max(Math.min(raw, 97), BAND.to + 3)
    : Math.min(Math.max(raw, BAND.from + 1), BAND.to - 1);
  return { low, high, position: Math.round(position * 10) / 10, state };
}

export function rangeText({ low, high }: Range, unit = ""): string {
  const text = low !== null && high !== null ? `${low} to ${high}` : high !== null ? `up to ${high}` : `${low} or more`;
  return `${text} ${unit}`.trim();
}

export type Reading = { text: string; tone: "bad" | "warn" | "muted" };

/** The lab's own flag decides; the range only says which way, and speaks up when the lab didn't flag it. */
export function reading(details: Record<string, string>): Reading {
  const { flag } = details;
  const range = labRange(details);
  const side = range?.state === "above" ? "High" : range?.state === "below" ? "Low" : null;
  if (flag === "pending") return { text: "Pending", tone: "warn" };
  if (flag === "abnormal") return { text: side ?? "Abnormal", tone: "bad" };
  if (side) return { text: side === "High" ? "Above range" : "Below range", tone: "bad" };
  if (flag === "normal") return { text: "Normal", tone: "muted" };
  return { text: range ? "In range" : "No range given", tone: "muted" };
}
