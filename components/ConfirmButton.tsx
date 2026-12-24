"use client";

import { useState } from "react";

/** Asks once, in place, before running something that can't be undone. */
export function ConfirmButton({ action, label, confirm }: { action: () => Promise<void>; label: string; confirm: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="link danger" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <form action={action} className="inline">
      <span>{confirm}</span>
      <button className="danger">{label}</button>
      <button type="button" className="link" onClick={() => setAsking(false)}>
        Keep it
      </button>
    </form>
  );
}
