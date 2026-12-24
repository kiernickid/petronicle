import { notFound } from "next/navigation";
import { saveRecord } from "@/app/actions.ts";
import { ActionForm } from "@/components/ActionForm.tsx";
import { FactFields } from "@/components/FactFields.tsx";
import { KIND_LABEL, KINDS } from "@/lib/fields.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getPet } from "@/lib/store.ts";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string; title?: string }> };

export default async function AddRecord({ params, searchParams }: Props) {
  const pet = await getPet(await currentOwnerId(), (await params).id);
  const { kind: requested, title } = await searchParams;
  const kind = KINDS.find((k) => k === requested);
  if (!pet || !kind) notFound();
  return (
    <section className="panel">
      <h1>
        Add a {KIND_LABEL[kind].one.toLowerCase()} for {pet.name}
      </h1>
      <ActionForm action={saveRecord.bind(null, { petId: pet.id, kind })} submit="Save">
        <FactFields kind={kind} title={title} />
      </ActionForm>
    </section>
  );
}
