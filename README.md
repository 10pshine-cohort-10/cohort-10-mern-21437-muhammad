# cohort-10-mern-21437-muhammad
Cohort 10 — MERN (NodeJS+ReactJS) assignment for Muhammad Jawad

## DraftlyNote

A notes app where every user keeps their own notes. Sign up, write with a rich text editor, tag and pin notes, search them, see a dashboard with a chart, switch between light and dark themes, and export notes as PDF, Word, Markdown or CSV or import them from CSV and Word files.

### Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Running it locally](#running-it-locally)
5. [Environment variables](#environment-variables)
6. [Scripts](#scripts)
7. [API](#api)
8. [Export and import formats](#export-and-import-formats)
9. [Database](#database)
10. [Security notes](#security-notes)
11. [Testing and SonarQube](#testing-and-sonarqube)
12. [Troubleshooting](#troubleshooting)
13. [Git branching strategy](#git-branching-strategy)

### Features

- **Accounts:** sign up, log in, log out (ends all sessions), edit name and email on the Profile page.
- **Sidebar navigation:** Dashboard, Notes and Profile (a bottom bar on phones).
- **Dashboard:** note, pinned and tag counts, a 14-day activity chart, top tags and recently edited notes.
- **Notes:** create, edit and delete with a rich text editor (headings, bold, italic, underline, strikethrough, lists, quotes, code, links, undo/redo).
- **Organise:** coloured tags, pin to top, search (title and text), filter by tag or pinned, sort, grid or list view.
- **Export:** all notes or a single note as PDF, Word (`.doc`), Markdown, CSV or a JSON backup.
- **Import:** CSV, Word (`.docx`, `.doc`, `.html`) and JSON backups, also by dragging a file onto the Notes page.
- **Themes:** light, dark or follow the system, chosen with the sun/moon button or on the Profile page.
- **Keyboard:** `/` focuses search and `n` starts a new note on the Notes page; `Ctrl/Cmd + S` saves in the editor.
- **Sample data:** `npm run seed` adds 10 job search, study and exam notes (interview day checklist, STAR answers, exam day checklist and more).

### Tech Stack

- **Backend:** Node.js, Express, TypeScript (strict), zod validation
- **Database:** MySQL 8 (`mysql2`)
- **Frontend:** React 19, Vite, TypeScript, React Router, TipTap (rich text)
- **Auth:** bcrypt password hashes, signed JWTs, per-user data scoping
- **Logging:** Pino (`pino-http` for requests and responses, child loggers for activity)
- **Files:** `pdfkit` (PDF), `htmlparser2` and `mammoth` (reading Word files), `sanitize-html`
- **Testing:** Mocha + Chai + Supertest (backend), Jest + Testing Library (frontend)
- **Code quality:** SonarQube (`sonar-project.properties`), ESLint, `tsc`

### Project Structure

```
.
├── backend/    Express API
│   ├── db/migrations/   SQL schema, applied in file order by `npm run migrate`
│   ├── src/
│   │   ├── config/        env, pino logger, MySQL pool
│   │   ├── routes/        URL -> controller wiring
│   │   ├── controllers/   HTTP in/out only
│   │   ├── services/      business rules (auth, notes)
│   │   ├── repositories/  all SQL lives here
│   │   ├── middleware/    authenticate, validate, global error handler
│   │   ├── validation/    zod schemas
│   │   ├── files/         PDF, Word, Markdown, CSV export and import
│   │   └── db/            migrate and seed scripts, sample notes
│   └── tests/
└── frontend/   React client
    └── src/
        ├── pages/         Login, Signup, Dashboard, Notes, NoteEditor, Profile
        ├── components/    AppShell (sidebar), NoteCard, RichTextEditor, TagInput, Menu, toasts, icons
        ├── context/       auth, theme, toast providers
        ├── api/           fetch client and typed API calls
        └── hooks, utils   shared helpers
```

### Running it locally

You need Node 20.19+ (or 22.12+) and a MySQL 8 server.

```bash
# 1. backend
cd backend
cp .env.example .env     # then fill in DB_PASSWORD and JWT_SECRET (see the comments in the file)
npm install
npm run migrate          # creates the database and tables
npm run dev              # API on http://localhost:5000

# 2. frontend, in a second terminal
cd frontend
npm install
npm run dev              # app on http://localhost:5173, /api is proxied to the backend

# 3. optional: add the sample notes to an account you created in the app
cd backend
npm run seed -- you@example.com
```

Open http://localhost:5173, sign up, then run the seed command with the same email to fill your account with the sample notes. Running it again does not duplicate notes.

In production the frontend calls `/api` on its own origin, so serve it behind a reverse proxy that forwards `/api` to the backend.

### Environment variables

Set in `backend/.env` (never commit it; `.env.example` lists every key).

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV`, `CORS_ORIGIN` | server port, mode, allowed browser origin |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `DB_SSL_CA` | optional path to the server CA certificate, needed when MySQL uses `caching_sha2_password` over TCP |
| `JWT_SECRET` | at least 32 random characters (required outside tests) |
| `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS` | token lifetime and password hashing cost |
| `AUTH_RATE_LIMIT_MAX` | login/signup attempts per IP per window |

### Scripts

| | backend | frontend |
|---|---|---|
| dev server | `npm run dev` | `npm run dev` |
| build | `npm run build` | `npm run build` |
| tests | `npm test` | `npm test` |
| coverage | `npm run test:coverage` | `npm run test:coverage` |
| lint | `npm run lint` | `npm run lint` |
| type check | `npm run typecheck` | `npm run typecheck` |
| database | `npm run migrate`, `npm run seed -- <email>` | – |

### API

All routes are under `/api`. Everything except health, register and login needs `Authorization: Bearer <token>`. Errors look like `{ "success": false, "message": "...", "details": [{ "field", "message" }] }`.

| Method | Path | |
|---|---|---|
| GET | `/health` | liveness check |
| POST | `/auth/register` | `{ name, email, password }` -> `{ user, token }` |
| POST | `/auth/login` | `{ email, password }` -> `{ user, token }` |
| GET | `/auth/me` | current user and note stats |
| PUT | `/auth/me` | `{ name, email }` -> `{ user }` (409 if the email is taken) |
| POST | `/auth/logout` | ends every session of the user (204) |
| GET | `/notes` | optional `search`, `tag`, `pinned=true` |
| POST | `/notes` | `{ title, content, tags, isPinned }` |
| GET / PUT / DELETE | `/notes/:id` | a note you own (404 otherwise) |
| GET | `/notes/export` | download, `format=pdf\|doc\|md\|csv\|json` (default json), optional `ids=1,2,3` |
| POST | `/notes/import` | `{ notes: [...] }` (the JSON backup), up to 500 |
| POST | `/notes/import/file` | raw file body, `format=csv\|doc\|docx`, `name=<file name>`, max 5 MB |
| GET | `/tags` | your tags with counts |

### Export and import formats

| Format | Export | Import |
|---|---|---|
| PDF | one A4 document, notes separated by page breaks | – |
| Word | `.doc` (Word opens HTML documents), keeps headings, lists and links | the app's own `.doc`/`.html` exports note by note; any other Word HTML file or `.docx` becomes one note |
| Markdown | `.md` | – |
| CSV | `title, content, tags, pinned, created_at, updated_at`, tags split by `;` | needs a `title` or `content` column; `tags` and `pinned` are optional |
| JSON | full backup | full backup |

Limits: old binary `.doc` files (Word 97–2003) are refused with a message asking for `.docx`. CSV cells that start with `=`, `+`, `-` or `@` get a leading `'` so spreadsheets don't run them as formulas. The PDF uses the built-in PDF fonts, which only cover Western European characters; anything else (Urdu, Arabic, CJK, emoji) prints as `?`, so use Word or Markdown for those notes.

### Database

`users` ← `notes` → `note_tags` ← `tags`. Deleting a user cascades to their notes and tags. Notes keep the sanitised HTML from the editor in `content` and a plain text copy in `content_text`, which is what search runs against. See [`backend/db/migrations/001_initial_schema.sql`](backend/db/migrations/001_initial_schema.sql).

### Security notes

- Passwords are hashed with bcrypt (12 rounds) and limited to 72 characters, bcrypt's real limit.
- Login answers the same way for a wrong password and an unknown email, and does the same amount of hashing work for both.
- Login and signup are rate limited per IP.
- Logging out bumps a `token_version` on the user, so the old token stops working immediately instead of living out its expiry.
- Note HTML is sanitised on the server before it is stored, and the client never renders it as HTML in lists.
- Request logs redact `Authorization`, cookies, passwords and tokens, and malformed request bodies are never logged.
- Every query is parameterised, and every note query is scoped to the signed-in user.

### Testing and SonarQube

Run `npm test` in `backend` (Mocha, in-memory repositories plus a fake pool, so no database is needed) and in `frontend` (Jest; add `--runInBand` on slow machines). Generate coverage with `npm run test:coverage` in both packages, then run the scanner from the repo root. The steps are at the top of [`sonar-project.properties`](sonar-project.properties). Rule sets for JavaScript/TypeScript are chosen with a quality profile on the SonarQube server.

### Troubleshooting

- **`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`:** set `DB_SSL_CA` to your MySQL server's `ca.pem`, or use a MySQL user with `mysql_native_password`.
- **Frontend shows 502 / network error:** the backend is not running or `PORT` differs from the proxy target in `frontend/vite.config.ts`.
- **`npm run seed` says no account found:** sign up in the app first and use that exact email.
- **A file will not import:** check the message under the file name; CSV needs a `title` or `content` column, and `.doc` files saved in the old binary format must be re-saved as `.docx`.

### Git Branching Strategy

- `main` — production-ready code only, merged into via PR from `develop`.
- `develop` — integration branch where completed features land before a release to `main`.
- `feature/<frontend|backend>/<name>` — new functionality, branched from `develop`.
- `bugfix/<frontend|backend>/<name>` — bug fixes, branched from `develop`.

All work branches off `develop` and opens a PR back into `develop`.
