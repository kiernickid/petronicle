import { notFound } from "next/navigation";
import { deleteRecord, saveRecord } from "@/app/actions.ts";
import { ActionForm } from "@/components/ActionForm.tsx";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { FactFields } from "@/components/FactFields.tsx";
import { KIND_LABEL } from "@/lib/fields.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getRecord } from "@/lib/store.ts";

export default async function EditRecord({ params }: { params: Promise<{ id: string }> }) {
  const record = await getRecord(await currentOwnerId(), (await params).id);
  if (!record) notFound();
  return (
    <section className="panel">
      <h1>Edit {KIND_LABEL[record.kind].one.toLowerCase()}</h1>
      {record.sources.map((s) => (
        <blockquote key={s.document_id + s.page}>
          {s.quote}{" "}
          <a href={`/documents/${s.document_id}/file#page=${s.page}`} target="_blank">
            {s.filename}, page {s.page}
          </a>
        </blockquote>
      ))}
      <ActionForm action={saveRecord.bind(null, { recordId: record.id })} submit="Save">
        <FactFields kind={record.kind} fact={record} />
      </ActionForm>
      <ConfirmButton action={deleteRecord.bind(null, record.id)} label="Delete entry" confirm="Delete this entry for good?" />
    </section>
  );
}
