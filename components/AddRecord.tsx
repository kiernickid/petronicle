"use client";

import Link from "next/link";
import { useRef } from "react";
import { UploadForm } from "@/components/UploadForm.tsx";
import { KIND_LABEL, KINDS } from "@/lib/fields.ts";

/** A button that opens the upload form, with the option to type an entry in instead. */
export function AddRecord({ petId, label, primary = false }: { petId: string; label: string; primary?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={primary ? undefined : "quiet"} onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label={label}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        <div className="dialog-body">
          <div className="dialog-head">
            <h2>{label}</h2>
            <button type="button" className="link" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          <p>Choose a PDF or photo. You'll check what was found before anything is saved.</p>
          <UploadForm petId={petId} />
          <p className="muted small">
            The file is sent to the Claude API to be read, including any names and addresses printed on it.
          </p>
          <p className="small">
            Or type it in:{" "}
            {KINDS.map((kind, i) => (
              <span key={kind}>
                {i > 0 && ", "}
                <Link href={`/pets/${petId}/add?kind=${kind}`}>{KIND_LABEL[kind].one.toLowerCase()}</Link>
              </span>
            ))}
          </p>
        </div>
      </dialog>
    </>
  );
}
