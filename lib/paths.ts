import os from "node:os";
import path from "node:path";

// Kept outside the project: ~/Documents is often synced to iCloud, which can corrupt a
// live database and would copy medical records off this computer.
export const DATA_DIR =
  process.env.ANIMAL_RECORD_DATA ??
  path.join(os.homedir(), "Library", "Application Support", "animal-record");

export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
