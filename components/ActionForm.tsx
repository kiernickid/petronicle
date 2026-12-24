"use client";

import { startTransition, useActionState, type ReactNode } from "react";
import type { FormState } from "@/app/actions.ts";

/** A form that shows the error its server action returns and keeps what was typed. */
export function ActionForm({
  action,
  submit,
  children,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  children: ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  return (
    <form
      onSubmit={(event) => {
        // Submitting by hand stops React from resetting the fields when there's an error.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => dispatch(form));
      }}
    >
      {children}
      <div className="submit">
        <button disabled={pending}>{pending ? "Saving..." : submit}</button>
        {state?.error && <p role="alert" className="error">{state.error}</p>}
      </div>
    </form>
  );
}
