import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddRecord } from "@/components/AddRecord.tsx";
import { LabResults } from "@/components/LabResults.tsx";
import { PetPortrait } from "@/components/PetPortrait.tsx";
import { Conditions, Files, Medications, Weights } from "@/components/RecordLists.tsx";
import { VaccineBars } from "@/components/VaccineBars.tsx";
import { Visits } from "@/components/Visits.tsx";
import { today } from "@/lib/dates.ts";
import { latestByName, SECTION_OF, SECTIONS, type Section } from "@/lib/overview.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { getPet, listPetDocuments, listRecords, type Pet, type RecordRow } from "@/lib/store.ts";
import { vaccineStatuses } from "@/lib/vaccines.ts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; section: string }> };

const isSection = (value: string): value is Section => Object.hasOwn(SECTIONS, value);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section } = await params;
  return isSection(section) ? { title: SECTIONS[section] } : {};
}

export default async function SectionPage({ params }: Props) {
  const { id, section } = await params;
  const ownerId = await currentOwnerId();
  const pet = await getPet(ownerId, id);
  if (!pet || !isSection(section)) notFound();
  const [records, documents] = await Promise.all([listRecords(ownerId, pet.id), listPetDocuments(ownerId, pet.id)]);
  const empty = section === "files" ? documents.length === 0 : !records.some((r) => SECTION_OF[r.kind] === section);

  return (
    <>
      <div className="hero compact">
        <div>
          <Link className="back" href={`/pets/${pet.id}`}>
            Back to {pet.name}
          </Link>
          <h1>{SECTIONS[section]}</h1>
          <div className="hero-actions">
            <AddRecord petId={pet.id} label="Add a record" primary />
          </div>
        </div>
        <PetPortrait species={pet.species} color={pet.color} breed={pet.breed} />
      </div>
      {empty ? (
        <p>Nothing here yet. Add a record and anything it says about this will show up here.</p>
      ) : section === "files" ? (
        <Files documents={documents} />
      ) : (
        <Body section={section} pet={pet} records={records} />
      )}
    </>
  );
}

function Body({ section, pet, records }: { section: Exclude<Section, "files">; pet: Pet; records: RecordRow[] }) {
  switch (section) {
    case "visits":
      return <Visits records={records} />;
    case "vaccines":
      return (
        <>
          <p>Open a vaccine to see what it protects against.</p>
          <VaccineBars statuses={vaccineStatuses(records, today())} today={today()} petId={pet.id} />
          <p className="muted small sources">
            Explanations are general information.{" "}
            <a
              href={
                pet.species === "dog"
                  ? "https://www.aaha.org/resources/2022-aaha-canine-vaccination-guidelines/"
                  : "https://www.aaha.org/resources/core-vaccines-for-pet-cats/"
              }
            >
              Read more from AAHA
            </a>
          </p>
        </>
      );
    case "labs":
      return (
        <>
          <p>
            The latest result for each test. The shaded part of a bar is the lab's normal range. Open a test to see what it
            checks.
          </p>
          <LabResults labs={latestByName(records, "lab")} history={records} />
          <p className="muted small sources">
            Healthy pets can land slightly outside a range, and one result rarely tells the whole story. Your vet can say
            what these mean for {pet.name}. Explanations are general information. To read more:{" "}
            <a href="https://www.merckvetmanual.com/clinical-pathology-and-procedures/diagnostic-procedures-for-the-private-practice-laboratory/clinical-biochemistry">
              blood tests (Merck Veterinary Manual)
            </a>
            , <a href="https://www.heartwormsociety.org/pet-owner-resources/heartworm-basics">heartworm (American Heartworm Society)</a>.
          </p>
        </>
      );
    case "medications":
      return <Medications records={records} />;
    case "conditions":
      return <Conditions records={records} />;
    case "weight":
      return <Weights records={records} />;
  }
}
