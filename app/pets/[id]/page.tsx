import Link from "next/link";
import { notFound } from "next/navigation";
import { AddRecord } from "@/components/AddRecord.tsx";
import { Alerts, MissingInfo } from "@/components/Attention.tsx";
import { PetPortrait } from "@/components/PetPortrait.tsx";
import { ageText, today } from "@/lib/dates.ts";
import { headline } from "@/lib/headline.ts";
import { buildAlerts, buildTiles, SECTIONS } from "@/lib/overview.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getPet, listOpenQuestions, listPetDocuments, listRecords } from "@/lib/store.ts";
import { buildTodos } from "@/lib/todos.ts";
import { vaccineStatuses } from "@/lib/vaccines.ts";

export const dynamic = "force-dynamic";

export default async function PetHome({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await currentOwnerId();
  const pet = await getPet(ownerId, (await params).id);
  if (!pet) notFound();
  const [records, questions, documents] = await Promise.all([
    listRecords(ownerId, pet.id),
    listOpenQuestions(pet.id),
    listPetDocuments(ownerId, pet.id),
  ]);
  const vaccines = vaccineStatuses(records, today());
  const alerts = buildAlerts(records, vaccines);
  const todos = buildTodos(vaccines, questions);
  const hasVet = pet.vet_clinic || pet.vet_name;
  const about = [
    pet.breed ?? (pet.species === "dog" ? "Dog" : "Cat"),
    pet.sex?.toLowerCase(),
    pet.birth_date && `${pet.birth_date_estimated ? "about " : ""}${ageText(pet.birth_date, today())} old`,
  ].filter(Boolean);

  return (
    <>
      <div className="hero">
        <div>
          <h1>{headline(pet.name, vaccines)}</h1>
          <p>{about.join(", ")}</p>
          {hasVet && (
            <p className="vet">
              <b>Current vet:</b> {[pet.vet_name, pet.vet_clinic].filter(Boolean).join(", ")}
              <span>
                {pet.vet_phone && <a href={`tel:${pet.vet_phone.replace(/[^\d+]/g, "")}`}>{pet.vet_phone}</a>}
                {pet.vet_email && <a href={`mailto:${encodeURIComponent(pet.vet_email)}`}>{pet.vet_email}</a>}
                <Link href={`/pets/${pet.id}/vet`}>Change vet</Link>
              </span>
            </p>
          )}
          <div className="hero-actions">
            <AddRecord petId={pet.id} label="Add a record" primary />
            <Link className="button outline" href={`/pets/${pet.id}/edit`}>
              {pet.name}'s profile
            </Link>
            {!hasVet && (
              <Link className="button outline" href={`/pets/${pet.id}/vet`}>
                Add current vet
              </Link>
            )}
          </div>
        </div>
        <PetPortrait species={pet.species} color={pet.color} breed={pet.breed} />
      </div>

      {alerts.length > 0 && <Alerts alerts={alerts} petId={pet.id} />}
      {todos.length > 0 && <MissingInfo todos={todos} petId={pet.id} />}

      <nav className="tiles" aria-label={`${pet.name}'s records`}>
        {buildTiles(records, vaccines, documents).map((t) => (
          <Link key={t.section} href={`/pets/${pet.id}/${t.section}`}>
            <h2>{SECTIONS[t.section]}</h2>
            <span className={`key-fact ${t.tone ?? ""}`}>{t.fact}</span>
            <span className="muted">{t.detail}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
