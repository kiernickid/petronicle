import type { Extraction } from "./extraction.ts";
import { pool, type Db } from "./db.ts";
import type { Details, Kind } from "./fields.ts";
import type { Mime } from "./storage.ts";

export type Pet = {
  id: string;
  name: string;
  species: "dog" | "cat";
  breed: string | null;
  color: string | null;
  sex: string | null;
  birth_date: string | null;
  birth_date_estimated: boolean;
  microchip: string | null;
  vet_clinic: string | null;
  vet_name: string | null;
  vet_phone: string | null;
  vet_email: string | null;
};

export type Source = { document_id: string; filename: string; page: number; quote: string };

export type RecordRow = {
  id: string;
  pet_id: string;
  kind: Kind;
  title: string;
  occurred_on: string | null;
  details: Details;
  sources: Source[];
};

export type DocumentRow = {
  id: string;
  pet_id: string | null;
  filename: string;
  mime: Mime;
  status: "extracting" | "needs_review" | "confirmed" | "failed";
  extraction: Extraction | null;
  error: string | null;
  stalled: boolean;
  created_at: Date;
};

export type OpenQuestion = {
  id: string;
  document_id: string | null;
  message: string;
  page: number | null;
  topic: string | null;
  needs: "document" | "answer" | null;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Extraction runs inside the server process, so a restart can strand a document.
const DOCUMENT = `id, pet_id, filename, mime, status, extraction, error, created_at,
  (status = 'extracting' AND extraction_started_at < now() - interval '10 minutes') AS stalled`;

const RECORD = `
  SELECT r.id, r.pet_id, r.kind, r.title, r.occurred_on, r.details,
    coalesce(json_agg(json_build_object('document_id', d.id, 'filename', d.filename, 'page', s.page, 'quote', s.quote)
      ORDER BY d.created_at, s.page) FILTER (WHERE d.id IS NOT NULL), '[]') AS sources
  FROM records r
  JOIN pets p ON p.id = r.pet_id
  LEFT JOIN record_sources s ON s.record_id = r.id
  LEFT JOIN documents d ON d.id = s.document_id`;

export async function listPets(ownerId: string, db: Db = pool): Promise<Pet[]> {
  return (await db.query("SELECT * FROM pets WHERE owner_id = $1 ORDER BY name", [ownerId])).rows;
}

export async function getPet(ownerId: string, id: string, db: Db = pool): Promise<Pet | null> {
  if (!UUID.test(id)) return null;
  return (await db.query("SELECT * FROM pets WHERE owner_id = $1 AND id = $2", [ownerId, id])).rows[0] ?? null;
}

export async function listRecords(ownerId: string, petId: string, db: Db = pool): Promise<RecordRow[]> {
  const sql = `${RECORD} WHERE p.owner_id = $1 AND r.pet_id = $2
    GROUP BY r.id ORDER BY r.occurred_on DESC NULLS LAST, r.created_at, r.title`;
  return (await db.query(sql, [ownerId, petId])).rows;
}

export async function getRecord(ownerId: string, id: string): Promise<RecordRow | null> {
  if (!UUID.test(id)) return null;
  return (await pool.query(`${RECORD} WHERE p.owner_id = $1 AND r.id = $2 GROUP BY r.id`, [ownerId, id])).rows[0] ?? null;
}

export async function getDocument(ownerId: string, id: string): Promise<DocumentRow | null> {
  if (!UUID.test(id)) return null;
  const sql = `SELECT ${DOCUMENT} FROM documents WHERE owner_id = $1 AND id = $2`;
  return (await pool.query(sql, [ownerId, id])).rows[0] ?? null;
}

/** Documents still waiting on a reading or on the owner. */
export async function listUnfinished(ownerId: string): Promise<DocumentRow[]> {
  const sql = `SELECT ${DOCUMENT} FROM documents WHERE owner_id = $1 AND status <> 'confirmed' ORDER BY created_at`;
  return (await pool.query(sql, [ownerId])).rows;
}

export async function listPetDocuments(ownerId: string, petId: string): Promise<DocumentRow[]> {
  const sql = `SELECT ${DOCUMENT} FROM documents
    WHERE owner_id = $1 AND pet_id = $2 AND status = 'confirmed' ORDER BY created_at DESC`;
  return (await pool.query(sql, [ownerId, petId])).rows;
}

export async function listOpenQuestions(petId: string): Promise<OpenQuestion[]> {
  const sql = "SELECT id, document_id, message, page, topic, needs FROM open_questions WHERE pet_id = $1 AND resolved_at IS NULL ORDER BY created_at";
  return (await pool.query(sql, [petId])).rows;
}

export async function insertRecord(
  db: Db,
  petId: string,
  r: { kind: Kind; title: string; occurred_on: string | null; details: Details },
): Promise<string> {
  const sql = "INSERT INTO records (pet_id, kind, title, occurred_on, details) VALUES ($1, $2, $3, $4, $5) RETURNING id";
  return (await db.query(sql, [petId, r.kind, r.title, r.occurred_on, r.details])).rows[0].id;
}
