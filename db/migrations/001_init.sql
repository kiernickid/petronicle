CREATE TABLE owners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES owners(id),
  name text NOT NULL,
  species text NOT NULL CHECK (species IN ('dog', 'cat')),
  breed text,
  color text,
  sex text,
  birth_date date,
  birth_date_estimated boolean NOT NULL DEFAULT false,
  microchip text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pets_owner ON pets(owner_id);

-- An uploaded file. The extraction is a draft until the owner confirms it.
CREATE TABLE documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES owners(id),
  pet_id uuid REFERENCES pets(id),
  filename text NOT NULL,
  mime text NOT NULL,
  size_bytes integer NOT NULL,
  sha256 text NOT NULL,
  status text NOT NULL CHECK (status IN ('extracting', 'needs_review', 'confirmed', 'failed')),
  extraction jsonb,
  model text,
  error text,
  extraction_started_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  UNIQUE (owner_id, sha256)
);

-- One confirmed fact about a pet. Kind-specific fields live in details (see lib/fields.ts).
CREATE TABLE records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('visit', 'vaccine', 'lab', 'medication', 'problem', 'weight')),
  title text NOT NULL,
  occurred_on date,
  details jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX records_pet_date ON records(pet_id, occurred_on DESC);

-- Where each fact came from. A fact repeated in several files has several sources.
CREATE TABLE record_sources (
  record_id uuid NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page integer NOT NULL,
  quote text NOT NULL DEFAULT '',
  PRIMARY KEY (record_id, document_id, page)
);

-- Things the paperwork left unclear, for the owner to resolve.
CREATE TABLE open_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id uuid NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  document_id uuid REFERENCES documents(id) ON DELETE CASCADE,
  message text NOT NULL,
  page integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- The only account until logins exist (see lib/owner.ts).
INSERT INTO owners (id, name) VALUES ('00000000-0000-4000-8000-000000000001', 'Me');
