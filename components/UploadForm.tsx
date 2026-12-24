"use client";

import { useActionState } from "react";
import { uploadDocument } from "@/app/actions.ts";

export function UploadForm({ petId }: { petId?: string }) {
  const [state, action, pending] = useActionState(uploadDocument, null);
  return (
    <form action={action} className="upload-form">
      {petId && <input type="hidden" name="pet_id" value={petId} />}
      <input
        type="file"
        name="file"
        required
        aria-label="Record to upload"
        accept="application/pdf,image/jpeg,image/png,image/webp"
      />
      <button disabled={pending}>{pending ? "Uploading..." : "Upload record"}</button>
      {state?.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}
