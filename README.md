# petronicle

All your pets records in one place

A medical history for your dog or cat, built from the records your vets give you. Upload a PDF or photo, check what was
found, and it joins your pet's timeline.

## Run it

```bash
./start
```

Then open http://localhost:3000. Press Ctrl+C to stop. The first run creates the database.

It needs Node 23 or newer and the Postgres command-line tools (`initdb`, `pg_ctl`, `psql`) on your PATH.

## Connect Claude

Reading a record uses the Claude API, which is billed by usage to a Claude Console account. Sign in once:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

If you have several sign-ins, put `ANTHROPIC_PROFILE=<name>` in a file called `.env.local` to choose the one `./start` uses.
Git ignores that file.

If you set `ANTHROPIC_API_KEY`, set it in the terminal where you run `./start`.

## Where your data lives

- The database and original files are in `~/Library/Application Support/animal-record`, outside this folder so that
  iCloud doesn't sync them. Nothing backs that folder up except your own backups, such as Time Machine.
- Each uploaded file is sent to the Claude API to be read, including names and addresses printed on it.
- There is no login. The app only answers requests from this computer.

## How it works

1. `app/actions.ts` stores the upload and asks Claude to read it (`lib/extract.ts`), using the structure in
   `lib/extraction.ts`. Anything the document doesn't state comes back empty.
2. The review page shows each fact with its quote and page. Nothing is saved until you confirm.
3. `lib/match.ts` compares each fact with what's on file, to link duplicates and complete pending lab results.
4. `lib/vaccines.ts` works out vaccine status from dates and durations in the records only. It never assumes a schedule.

5. `lib/todos.ts` turns gaps into the to-do list. Missing vaccine dates come from the records, so they clear when a date
   is added.

6. `lib/glossary.ts` holds the plain-language explanations of vaccines and lab tests. The text is
   fixed, drafted with Claude from the sources listed there, and hasn't been reviewed by a vet. A test it doesn't know shows no explanation. `lib/ranges.ts` places a result against the lab's printed range.

7. `lib/overview.ts` builds the pet home page: its alerts, and a tile for each section. The sections (visits, vaccines,
   labs and so on) share one route, `app/pets/[id]/[section]/page.tsx`.

Every table is scoped to an owner. `lib/owner.ts` is the one place to change when logins are added.

## Keep private data out of git

This repository is for code only. Medical records, keys and account details never belong in it. Turn on the check once per
clone, and it runs before every commit and push:

```bash
git config core.hooksPath .githooks
```

It blocks documents, images, database files, `.env` files, keys, email addresses and phone numbers. Add your own words to
block, such as a pet's or clinic's name, one per line in `.private-terms`. Git ignores that file.

## Develop

```bash
npm test            # date, matching, vaccine and extraction rules
npm run typecheck
```

Database changes go in a new numbered file in `db/migrations`; `./start` applies them.
