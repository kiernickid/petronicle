import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateVet } from "@/app/actions.ts";
import { ActionForm } from "@/components/ActionForm.tsx";
import { formatDate } from "@/lib/dates.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getPet, listRecords } from "@/lib/store.ts";

export const metadata: Metadata = { title: "Current vet" };

export default async function CurrentVet({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await currentOwnerId();
  const pet = await getPet(ownerId, (await params).id);
  if (!pet) notFound();
  const visits = (await listRecords(ownerId, pet.id)).filter((r) => r.kind === "visit");
  const seen = (name: "clinic" | "vet") => [...new Set(visits.flatMap((v) => v.details[name] ?? []))];

  // Visits can be with whichever vet was free, so suggest the clinic but leave the vet to the owner.
  const saved = pet.vet_clinic || pet.vet_name;
  const latest = saved ? undefined : visits.find((v) => v.details.clinic);

  return (
    <section className="panel">
      <Link href={`/pets/${pet.id}`}>Back to {pet.name}</Link>
      <h1>{pet.name}'s current vet</h1>
      {latest && (
        <p>
          The clinic comes from {pet.name}'s {latest.occurred_on ? `${formatDate(latest.occurred_on)} visit` : "latest visit"}.
          Change it if that's not where you go now.
        </p>
      )}
      <ActionForm action={updateVet.bind(null, pet.id)} submit="Save vet">
        <div className="fields vet-fields">
          <label>
            Clinic
            <input name="vet.clinic" list="clinics" autoComplete="off" defaultValue={pet.vet_clinic ?? latest?.details.clinic ?? ""} />
          </label>
          <label>
            Vet's name (optional)
            <input name="vet.name" list="vets" autoComplete="off" defaultValue={pet.vet_name ?? ""} />
          </label>
          <label>
            Phone (optional)
            <input name="vet.phone" type="tel" autoComplete="off" defaultValue={pet.vet_phone ?? ""} />
          </label>
          <label>
            Email (optional)
            <input name="vet.email" type="email" autoComplete="off" defaultValue={pet.vet_email ?? ""} />
          </label>
        </div>
        <datalist id="clinics">
          {seen("clinic").map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <datalist id="vets">
          {seen("vet").map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
        {saved && <p className="muted small">To remove this vet, clear every field and save.</p>}
      </ActionForm>
    </section>
  );
}
