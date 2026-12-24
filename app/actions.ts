"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { cleanDate } from "@/lib/dates.ts";
import { pool, transaction } from "@/lib/db.ts";
import { extract } from "@/lib/extract.ts";
import { birthDate, toCandidates } from "@/lib/extraction.ts";
import { FIELDS, KINDS, type Details, type Kind } from "@/lib/fields.ts";
import { match, type Fact } from "@/lib/match.ts";
import { SECTION_OF } from "@/lib/overview.ts";
import { currentOwnerId } from "@/lib/owner.ts";
import { deleteStored, MAX_UPLOAD_BYTES, readStored, saveFile, sha256, sniff } from "@/lib/storage.ts";
import { getDocument, getPet, getRecord, insertRecord, listRecords, type RecordRow } from "@/lib/store.ts";

export type FormState = { error: string } | null;

const field = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

function readFact(form: FormData, prefix: string, kind: Kind): Fact {
  const details: Details = {};
  for (const f of FIELDS[kind]) {
    const value = field(form, `${prefix}d.${f.name}`);
    if (value) details[f.name] = value;
  }
  return { kind, title: field(form, `${prefix}title`), occurred_on: cleanDate(field(form, `${prefix}date`)), details };
}

function readPet(form: FormData) {
  const species = field(form, "pet.species");
  return {
    name: field(form, "pet.name"),
    species: species === "dog" || species === "cat" ? species : null,
    breed: field(form, "pet.breed") || null,
    color: field(form, "pet.color") || null,
    sex: field(form, "pet.sex") || null,
    birth_date: cleanDate(field(form, "pet.birth_date")),
    microchip: field(form, "pet.microchip") || null,
  };
}

// ---------------------------------------------------------------- documents

async function runExtraction(documentId: string): Promise<void> {
  try {
    const { rows } = await pool.query("SELECT mime FROM documents WHERE id = $1", [documentId]);
    const { extraction, model } = await extract(await readStored(documentId), rows[0].mime);
    await pool.query(
      "UPDATE documents SET status = 'needs_review', extraction = $2, model = $3, error = NULL WHERE id = $1",
      [documentId, extraction, model],
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await pool.query("UPDATE documents SET status = 'failed', error = $2 WHERE id = $1", [documentId, message]);
  }
}

export async function uploadDocument(_: FormState, form: FormData): Promise<FormState> {
  const ownerId = await currentOwnerId();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a PDF or photo first." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "That file is over 20 MB. Try splitting it into smaller files." };

  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) return { error: "That file type isn't supported. Upload a PDF, JPEG, PNG or WebP." };

  const hash = sha256(bytes);
  const existing = await pool.query("SELECT id FROM documents WHERE owner_id = $1 AND sha256 = $2", [ownerId, hash]);
  if (existing.rows[0]) redirect(`/documents/${existing.rows[0].id}`);

  const pet = await getPet(ownerId, field(form, "pet_id"));
  const id = randomUUID();
  await saveFile(id, bytes);
  await pool.query(
    `INSERT INTO documents (id, owner_id, pet_id, filename, mime, size_bytes, sha256, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'extracting')`,
    [id, ownerId, pet?.id ?? null, file.name.slice(0, 200), mime, bytes.length, hash],
  );
  after(() => runExtraction(id));
  redirect(`/documents/${id}`);
}

export async function retryExtraction(documentId: string): Promise<void> {
  const document = await getDocument(await currentOwnerId(), documentId);
  if (!document) notFound();
  if (document.status === "failed" || document.stalled) {
    await pool.query(
      "UPDATE documents SET status = 'extracting', error = NULL, extraction_started_at = now() WHERE id = $1",
      [documentId],
    );
    after(() => runExtraction(documentId));
  }
  revalidatePath(`/documents/${documentId}`);
}

export async function discardDocument(documentId: string): Promise<void> {
  const { rowCount } = await pool.query(
    "DELETE FROM documents WHERE id = $1 AND owner_id = $2 AND status <> 'confirmed'",
    [documentId, await currentOwnerId()],
  );
  if (rowCount) await deleteStored(documentId);
  redirect("/");
}

export async function confirmDocument(documentId: string, _: FormState, form: FormData): Promise<FormState> {
  const ownerId = await currentOwnerId();
  const document = await getDocument(ownerId, documentId);
  if (!document?.extraction) notFound();
  const { extraction } = document;

  const choice = field(form, "pet");
  const profile = readPet(form);
  const existingPet = choice === "new" ? null : await getPet(ownerId, choice);
  if (choice !== "new" && !existingPet) return { error: "Choose which pet this record belongs to." };
  if (choice === "new" && (!profile.name || !profile.species)) {
    return { error: "Enter your pet's name and choose dog or cat." };
  }

  const chosen: { fact: Fact; page: number; quote: string }[] = [];
  for (const [i, candidate] of toCandidates(extraction).entries()) {
    if (!form.has(`f${i}.include`)) continue;
    const fact = readFact(form, `f${i}.`, candidate.kind);
    if (!fact.title) return { error: `One of the ${candidate.kind} entries needs a name.` };
    chosen.push({ fact, page: candidate.page, quote: candidate.quote });
  }

  const petId = await transaction(async (db) => {
    // Claim the document first so submitting twice can't file it twice.
    const claimed = await db.query(
      "UPDATE documents SET status = 'confirmed', confirmed_at = now() WHERE id = $1 AND status = 'needs_review'",
      [documentId],
    );
    if (!claimed.rowCount) return document.pet_id;

    const birth = birthDate(extraction.patient);
    let id = existingPet?.id;
    if (id) {
      // Fill blanks only; never overwrite what the owner already has on file.
      const p = extraction.patient;
      await db.query(
        `UPDATE pets SET breed = coalesce(breed, $2), color = coalesce(color, $3), sex = coalesce(sex, $4),
           microchip = coalesce(microchip, $5),
           birth_date_estimated = CASE WHEN birth_date IS NULL THEN $7 ELSE birth_date_estimated END,
           birth_date = coalesce(birth_date, $6)
         WHERE id = $1`,
        [id, p.breed || null, p.color || null, p.sex || null, p.microchip || null, birth?.date ?? null, birth?.estimated ?? false],
      );
    } else {
      const estimated = birth !== null && birth.estimated && birth.date === profile.birth_date;
      const { rows } = await db.query(
        `INSERT INTO pets (owner_id, name, species, breed, color, sex, birth_date, birth_date_estimated, microchip)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        [ownerId, profile.name, profile.species, profile.breed, profile.color, profile.sex, profile.birth_date, estimated, profile.microchip],
      );
      id = rows[0].id as string;
    }

    const onFile: (Fact & { id: string })[] = await listRecords(ownerId, id, db);
    for (const { fact, page, quote } of chosen) {
      // Compare again here: the owner may have edited it, or filed another document meanwhile.
      const found = match(fact, onFile);
      let recordId: string;
      if (found.type === "new") {
        recordId = await insertRecord(db, id, fact);
        onFile.push({ ...fact, id: recordId });
      } else {
        recordId = found.record.id;
        if (found.type === "updates") {
          await db.query(
            "UPDATE records SET title = $2, occurred_on = $3, details = $4, updated_at = now() WHERE id = $1",
            [recordId, fact.title, fact.occurred_on, fact.details],
          );
          Object.assign(found.record, fact);
        }
      }
      await db.query(
        "INSERT INTO record_sources (record_id, document_id, page, quote) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING",
        [recordId, documentId, page, quote],
      );
    }

    for (const [i, question] of extraction.open_questions.entries()) {
      if (!form.has(`q${i}`)) continue;
      await db.query("INSERT INTO open_questions (pet_id, document_id, message, page, topic, needs) VALUES ($1, $2, $3, $4, $5, $6)", [
        id,
        documentId,
        question.message,
        question.page,
        question.topic,
        question.needs,
      ]);
    }
    await db.query("UPDATE documents SET pet_id = $2 WHERE id = $1", [documentId, id]);
    return id;
  });

  revalidatePath("/", "layout");
  redirect(petId ? `/pets/${petId}` : "/");
}

// ---------------------------------------------------------------- pets and records

export async function updatePet(petId: string, _: FormState, form: FormData): Promise<FormState> {
  const pet = await getPet(await currentOwnerId(), petId);
  if (!pet) notFound();
  const p = readPet(form);
  if (!p.name || !p.species) return { error: "Enter your pet's name and choose dog or cat." };
  await pool.query(
    `UPDATE pets SET name = $2, species = $3, breed = $4, color = $5, sex = $6, microchip = $7, birth_date = $8,
       birth_date_estimated = birth_date_estimated AND birth_date IS NOT DISTINCT FROM $8
     WHERE id = $1`,
    [petId, p.name, p.species, p.breed, p.color, p.sex, p.microchip, p.birth_date],
  );
  redirect(`/pets/${petId}`);
}

/** Saves the pet's current vet. Clearing every field removes it. */
export async function updateVet(petId: string, _: FormState, form: FormData): Promise<FormState> {
  const pet = await getPet(await currentOwnerId(), petId);
  if (!pet) notFound();
  const [clinic, name, phone, email] = ["clinic", "name", "phone", "email"].map((f) => field(form, `vet.${f}`) || null);
  if ((phone || email) && !clinic && !name) return { error: "Enter the clinic or the vet's name." };
  if (phone && !/\d{3}/.test(phone)) return { error: "That phone number doesn't look right." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email address doesn't look right." };
  await pool.query("UPDATE pets SET vet_clinic = $2, vet_name = $3, vet_phone = $4, vet_email = $5 WHERE id = $1", [
    petId,
    clinic,
    name,
    phone,
    email,
  ]);
  revalidatePath("/pets/[id]", "layout");
  redirect(`/pets/${petId}`);
}

export async function saveRecord(
  target: { recordId: string } | { petId: string; kind: Kind },
  _: FormState,
  form: FormData,
): Promise<FormState> {
  const ownerId = await currentOwnerId();
  let record: RecordRow | null = null;
  let petId: string;
  let kind: Kind;
  if ("recordId" in target) {
    record = await getRecord(ownerId, target.recordId);
    if (!record) notFound();
    ({ pet_id: petId, kind } = record);
  } else {
    ({ petId, kind } = target);
    if (!KINDS.includes(kind) || !(await getPet(ownerId, petId))) notFound();
  }

  const fact = readFact(form, "", kind);
  if (!fact.title) return { error: "Enter a name." };
  if (kind === "weight" && !(Number(fact.details.value) > 0)) return { error: "Enter a weight above zero." };

  if (record) {
    await pool.query(
      "UPDATE records SET title = $2, occurred_on = $3, details = $4, updated_at = now() WHERE id = $1",
      [record.id, fact.title, fact.occurred_on, fact.details],
    );
  } else {
    await insertRecord(pool, petId, fact);
  }
  revalidatePath("/pets/[id]", "layout");
  redirect(`/pets/${petId}/${SECTION_OF[kind]}`);
}

export async function deleteRecord(recordId: string): Promise<void> {
  const record = await getRecord(await currentOwnerId(), recordId);
  if (!record) notFound();
  await pool.query("DELETE FROM records WHERE id = $1", [recordId]);
  revalidatePath("/pets/[id]", "layout");
  redirect(`/pets/${record.pet_id}/${SECTION_OF[record.kind]}`);
}

export async function resolveQuestions(questionIds: string[]): Promise<void> {
  await pool.query(
    `UPDATE open_questions q SET resolved_at = now() FROM pets p
     WHERE q.id = ANY($1::uuid[]) AND p.id = q.pet_id AND p.owner_id = $2`,
    [questionIds, await currentOwnerId()],
  );
  revalidatePath("/pets/[id]", "page");
}
