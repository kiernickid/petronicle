import { notFound } from "next/navigation";
import { updatePet } from "@/app/actions.ts";
import { ActionForm } from "@/components/ActionForm.tsx";
import { PetFields } from "@/components/PetFields.tsx";
import { currentOwnerId } from "@/lib/owner.ts";
import { getPet } from "@/lib/store.ts";

export default async function EditPet({ params }: { params: Promise<{ id: string }> }) {
  const pet = await getPet(await currentOwnerId(), (await params).id);
  if (!pet) notFound();
  return (
    <section className="panel">
      <h1>Edit {pet.name}'s profile</h1>
      <ActionForm action={updatePet.bind(null, pet.id)} submit="Save profile">
        <PetFields pet={pet} estimated={pet.birth_date_estimated} />
      </ActionForm>
    </section>
  );
}
