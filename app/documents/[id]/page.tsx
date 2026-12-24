import Link from "next/link";
import { notFound } from "next/navigation";
import { confirmDocument, discardDocument, retryExtraction } from "@/app/actions.ts";
import { ActionForm } from "@/components/ActionForm.tsx";
import { AutoRefresh } from "@/components/AutoRefresh.tsx";
import { ConfirmButton } from "@/components/ConfirmButton.tsx";
import { FactFields } from "@/components/FactFields.tsx";
import { PetFields } from "@/components/PetFields.tsx";
import { formatDate } from "@/lib/dates.ts";
import { birthDate, toCandidates, type Candidate, type Extraction } from "@/lib/extraction.ts";
import { KIND_LABEL, KINDS, optionLabel } from "@/lib/fields.ts";
import { match, normalize, type Match } from "@/lib/match.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getDocument, listPets, listRecords, type DocumentRow, type Pet, type RecordRow } from "@/lib/store.ts";

export const dynamic = "force-dynamic";

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const ownerId = await currentOwnerId();
  const document = await getDocument(ownerId, (await params).id);
  if (!document) notFound();

  if (document.status === "extracting" && !document.stalled) {
    return (
      <section className="panel" aria-live="polite">
        <AutoRefresh seconds={3} />
        <h1>Reading {document.filename}</h1>
        <p>This can take a couple of minutes. You can leave this page; the record will be waiting on your home page.</p>
        <div className="progress" />
      </section>
    );
  }

  if (document.status === "failed" || document.status === "extracting") {
    return (
      <section className="panel">
        <h1>{document.filename} couldn't be read</h1>
        <p className="error">{document.error ?? "Reading was interrupted, probably because the app was restarted."}</p>
        <form action={retryExtraction.bind(null, document.id)} className="inline">
          <button>Try again</button>
        </form>
        <ConfirmButton action={discardDocument.bind(null, document.id)} label="Discard file" confirm="Delete this upload?" />
      </section>
    );
  }

  if (document.status === "confirmed") {
    return (
      <>
        <h1>{document.filename}</h1>
        <p>
          You've already added this record.{" "}
          {document.pet_id && <Link href={`/pets/${document.pet_id}`}>See your pet's page</Link>}
        </p>
        <Original document={document} />
      </>
    );
  }

  const pets = await listPets(ownerId);
  return <Review document={document} extraction={document.extraction!} pets={pets} ownerId={ownerId} />;
}

function Original({ document }: { document: DocumentRow }) {
  const src = `/documents/${document.id}/file`;
  return document.mime === "application/pdf" ? (
    <iframe className="original" name="original" src={`${src}#navpanes=0`} title={`Original: ${document.filename}`} />
  ) : (
    <img className="original" src={src} alt={`Original: ${document.filename}`} />
  );
}

function suggestPet(patient: Extraction["patient"], pets: Pet[], uploadedFor: string | null): Pet | undefined {
  const chip = patient.microchip?.replace(/\D/g, "");
  return (
    (chip ? pets.find((p) => p.microchip?.replace(/\D/g, "") === chip) : undefined) ??
    pets.find((p) => normalize(p.name) === normalize(patient.name ?? "") && p.species === patient.species) ??
    pets.find((p) => p.id === uploadedFor)
  );
}

async function Review({
  document,
  extraction,
  pets,
  ownerId,
}: {
  document: DocumentRow;
  extraction: Extraction;
  pets: Pet[];
  ownerId: string;
}) {
  const { patient } = extraction;
  const pet = suggestPet(patient, pets, document.pet_id);
  const nameDiffers = pet && patient.name && normalize(pet.name) !== normalize(patient.name);
  const onFile = pet ? await listRecords(ownerId, pet.id) : [];
  const facts = toCandidates(extraction).map((fact, index) => ({ fact, index, found: match(fact, onFile) }));
  const birth = birthDate(patient);
  const isPdf = document.mime === "application/pdf";

  return (
    <div className="review">
      <div>
        <h1>Check what was found</h1>
        <p>{extraction.document_summary}</p>
        {!extraction.is_pet_medical_record && (
          <p className="notice">This doesn't look like a dog or cat medical record. Check it before adding anything.</p>
        )}
        <p className="muted">
          Untick anything that's wrong or that you don't want, and correct details where needed. Nothing is saved until
          you add it.
        </p>

        <ActionForm action={confirmDocument.bind(null, document.id)} submit="Add to record">
          <section>
            <h2>Pet</h2>
            {pets.length > 0 && (
              <label className="pick">
                This record is for
                <select name="pet" defaultValue={pet?.id ?? "new"}>
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value="new">A new pet</option>
                </select>
              </label>
            )}
            {pets.length === 0 && <input type="hidden" name="pet" value="new" />}
            {nameDiffers && (
              <p className="notice">
                The document names {patient.name}, not {pet.name}. Make sure it's for the right pet.
              </p>
            )}
            <details open={!pet}>
              <summary>{pet ? "Details for a new pet" : "Pet details"}</summary>
              <PetFields pet={{ ...patient, birth_date: birth?.date ?? null }} estimated={birth?.estimated ?? false} />
            </details>
          </section>

          {KINDS.map((kind) => {
            const group = facts.filter((f) => f.fact.kind === kind);
            if (group.length === 0) return null;
            return (
              <section key={kind}>
                <h2>{group.length === 1 ? KIND_LABEL[kind].one : KIND_LABEL[kind].many}</h2>
                {group.map(({ fact, index, found }) => (
                  <Fact key={index} documentId={document.id} isPdf={isPdf} fact={fact} index={index} found={found} />
                ))}
              </section>
            );
          })}

          {extraction.open_questions.length > 0 && (
            <section>
              <h2>Missing or unclear</h2>
              <p className="muted">Ticked items stay on your pet's page until you resolve them.</p>
              {extraction.open_questions.map((q, i) => (
                <label key={i} className="check">
                  <input type="checkbox" name={`q${i}`} defaultChecked />
                  <span>{q.message}</span>
                </label>
              ))}
            </section>
          )}
        </ActionForm>
        <ConfirmButton
          action={discardDocument.bind(null, document.id)}
          label="Discard file"
          confirm="Delete this upload and everything found in it?"
        />
      </div>
      <aside>
        <Original document={document} />
      </aside>
    </div>
  );
}

function headline(fact: Candidate): string {
  const d = fact.details;
  switch (fact.kind) {
    case "weight":
      return `${d.value} ${d.unit}`;
    case "lab":
      return d.result ? `${d.result}${d.unit ? ` ${d.unit}` : ""}` : optionLabel("lab", "flag", d.flag);
    case "visit":
      return d.clinic ?? "";
    default:
      return d.status === "unknown" ? "" : optionLabel(fact.kind, "status", d.status);
  }
}

function Fact({
  documentId,
  isPdf,
  fact,
  index,
  found,
}: {
  documentId: string;
  isPdf: boolean;
  fact: Candidate;
  index: number;
  found: Match<RecordRow>;
}) {
  return (
    <div className="fact">
      <label className="check">
        <input type="checkbox" name={`f${index}.include`} defaultChecked />
        <span>
          <strong>{fact.title}</strong> {headline(fact)}
          <span className="muted"> {fact.occurred_on ? formatDate(fact.occurred_on) : "No date stated"}</span>
          {found.type === "duplicate" && <span className="tag">Already on file</span>}
          {found.type === "updates" && <span className="tag">Completes a pending result</span>}
        </span>
      </label>
      <blockquote>
        {fact.quote}{" "}
        {isPdf && (
          // The query string makes the PDF viewer reload; a changed #page alone is ignored.
          <a href={`/documents/${documentId}/file?at=${fact.page}#page=${fact.page}&navpanes=0`} target="original">
            Page {fact.page}
          </a>
        )}
      </blockquote>
      <details>
        <summary>Edit details</summary>
        <FactFields kind={fact.kind} prefix={`f${index}.`} fact={fact} />
      </details>
    </div>
  );
}
