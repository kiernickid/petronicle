import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { UPLOAD_DIR } from "./paths.ts";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

export type Mime = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

/** Identifies a file by its contents; the name and the browser's type can't be trusted. */
export function sniff(bytes: Buffer): Mime | null {
  if (bytes.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP") {
    return "image/webp";
  }
  return null;
}

export const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

// Files are stored under the document id, never under the uploaded name.
const locate = (documentId: string) => path.join(UPLOAD_DIR, path.basename(documentId));

export async function saveFile(documentId: string, bytes: Buffer): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true, mode: 0o700 });
  await writeFile(locate(documentId), bytes, { mode: 0o600 });
}

export const readStored = (documentId: string) => readFile(locate(documentId));
export const deleteStored = (documentId: string) => rm(locate(documentId), { force: true });
