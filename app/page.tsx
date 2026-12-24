import Link from "next/link";
import { PetPortrait } from "@/components/PetPortrait.tsx";
import { UploadForm } from "@/components/UploadForm.tsx";
import { ageText, today } from "@/lib/dates.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { listPets, listUnfinished } from "@/lib/store.ts";

export const dynamic = "force-dynamic";

const STATUS = { extracting: "Being read", needs_review: "Ready for your review", failed: "Couldn't be read", confirmed: "" };

export default async function Home() {
  const ownerId = await currentOwnerId();
  const [pets, unfinished] = await Promise.all([listPets(ownerId), listUnfinished(ownerId)]);

  return (
    <>
      {unfinished.length > 0 && (
        <section className="notice">
          <h2>Records to finish</h2>
          <ul className="plain">
            {unfinished.map((d) => (
              <li key={d.id}>
                <Link href={`/documents/${d.id}`}>{d.filename}</Link> <span className="muted">{STATUS[d.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pets.length > 0 && (
        <section>
          <h1>Your pets</h1>
          <ul className="pets">
            {pets.map((p) => (
              <li key={p.id}>
                <Link href={`/pets/${p.id}`}>
                  <PetPortrait species={p.species} color={p.color} breed={p.breed} />
                  <div>
                  <strong>{p.name}</strong>
                  <span>
                    {[p.breed ?? (p.species === "dog" ? "Dog" : "Cat"), p.birth_date && ageText(p.birth_date, today())]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="panel upload">
        {pets.length === 0 ? <h1>Start with a vet record</h1> : <h2>Add a record</h2>}
        <p>
          Upload a visit summary, lab report or vaccine certificate for your dog or cat. You check what was found before
          anything is saved.
        </p>
        <UploadForm />
        <p className="muted small">
          The file is sent to the Claude API to be read, including any names and addresses printed on it. The original
          stays on this computer.
        </p>
      </section>
    </>
  );
}
