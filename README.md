# NoteNest

NoteNest is a note-taking web app with Markdown, tags, colours, pinning, instant search, PDF and Markdown export, and **live sync across browser tabs**.

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide icons, react-markdown, jsPDF, Sonner (toasts)
- **Backend:** Node.js, Express 5, TypeScript, Zod (validation), Helmet
- **Database:** SQLite through Node's built-in `node:sqlite` module
- **Real-time:** Socket.IO 4

---

## 1. Quick start

### Prerequisites

- **Node.js 22.13 or newer.** Node 26 LTS was used during development. Check with `node --version`.

### Install and run (development)

```bash
# from the project root
npm install
npm run dev
```

This starts both processes:

| Process | URL | Notes |
| --- | --- | --- |
| API + Socket.IO (Express) | http://localhost:4000 | restarts on file changes (`tsx watch`) |
| Web app (Vite) | **http://localhost:5173** | open this in your browser |

To run them in two separate terminals instead:

```bash
npm run dev:server   # terminal 1 → http://localhost:4000
npm run dev:client   # terminal 2 → http://localhost:5173
```

### Production build (single port)

```bash
npm run build
# macOS / Linux
SERVE_CLIENT=true npm start
# Windows PowerShell
$env:SERVE_CLIENT="true"; npm start
```

Then open http://localhost:4000. Express serves the built React app, the REST API and Socket.IO from the same origin.

### Environment variables

Both are optional; the defaults work out of the box. Copy the example files to change them:

- `server/.env.example` → `server/.env`: `PORT`, `HOST`, `DB_PATH`, `CLIENT_ORIGIN`, `SERVE_CLIENT`
- `client/.env.example` → `client/.env.local`: `VITE_PROXY_TARGET`, `VITE_API_URL`

Notes are stored in `server/data/notenest.db`. Delete that folder to start with an empty database.

---

## 2. Features

| Area | What you get |
| --- | --- |
| Notes | Create, edit and delete. A title is required and content may be empty. `createdAt` never changes; `updatedAt` moves forward on every change. |
| Organisation | Multiple tags per note (normalised, so `Work`, `#work` and ` work ` are the same tag), 8 preset colours, pinned notes always first |
| Search and filters | Instant search over title, content and tags (every word must match), tag filters (multi-select, a note must have all selected tags), a pinned-only view, and sorting by recently updated, recently created, oldest first or title. All of them combine. |
| Editor | A modal (full-screen on phones) with an **Edit / Preview** switch, a Markdown toolbar (heading, bold, italic, lists, quote, link, code), tag chips with suggestions, a colour picker and a pin toggle. Ctrl+S saves, and you are asked before unsaved changes are discarded. |
| Markdown | Headings, bold, italic, lists, links, code blocks, quotes, tables and task lists (GitHub-flavoured Markdown), rendered safely (see §5) |
| Real-time | Creating, editing, deleting or pinning in one tab shows up in every other tab immediately. There are "changed in another tab" toasts, a warning if a note you are editing changes elsewhere, and a catch-up after reconnecting. |
| Export | **PDF** of one note (title, tags, dates, formatted content, page numbers) from a card or the editor. **Markdown** of all notes in one `.md` file from the sidebar or Settings. |
| UX | Responsive masonry grid, mobile drawer sidebar, skeleton loading, empty states, toasts, delete confirmation, keyboard shortcuts (`N` new note, `/` search, `Esc` close) and reduced-motion support |
| Settings | Default sort order, card density, connection status, export, and a shortcut reference |

---

## 3. Architecture

```
.
├── package.json            npm workspaces + root scripts (dev, build, test, lint)
├── eslint.config.js        one lint config for both packages
├── playwright.config.ts    end-to-end tests (isolated ports + database)
├── e2e/                    browser tests: CRUD, two-tab sync, XSS, export, mobile
├── server/
│   ├── .env.example
│   ├── src/
│   │   ├── index.ts              entry: open DB, start server, graceful shutdown
│   │   ├── server.ts             wires Express + Socket.IO onto one HTTP server
│   │   ├── app.ts                Express app factory (helmet, CORS, JSON, routes, errors)
│   │   ├── config.ts             env parsing (process.loadEnvFile, no dotenv dependency)
│   │   ├── database/db.ts        SQLite connection + schema
│   │   ├── services/noteService.ts   all SQL and note rules (no HTTP knowledge)
│   │   ├── validation/noteSchemas.ts Zod schemas for body and query
│   │   ├── controllers/notesController.ts  validate → service → emit event → respond
│   │   ├── routes/notes.ts
│   │   ├── middleware/           HttpError + centralised error handler
│   │   ├── sockets/              Socket.IO server + NoteEvents abstraction
│   │   └── types/note.ts
│   └── tests/                    supertest API tests + Socket.IO integration tests
└── client/
    ├── .env.example
    ├── vite.config.ts      dev proxy: /notes and /socket.io → :4000
    └── src/
        ├── pages/NotesPage.tsx        composes the screen; owns UI state
        ├── hooks/useNotes.ts          data + real-time sync (REST + socket)
        ├── services/                  api.ts (typed fetch), socket.ts, clientId.ts
        ├── components/                NoteCard, NoteGrid, Sidebar, SearchBar, MarkdownPreview,
        │   ├── editor/                NoteEditor, TagInput, ColourPicker, FormatToolbar
        │   └── ui/                    Modal, Button, ConfirmDialog
        ├── utils/                     pure, unit-tested logic: notesReducer, filterNotes,
        │                              exportPdf, exportMarkdown, safeUrl, markdownFormat, …
        └── types/
```

### Main design decisions

1. **Layered backend (route → controller → service → database).** The service holds all SQL and business rules and knows nothing about HTTP. The controller validates with Zod, calls the service, then announces the change. Each layer can be tested on its own.
2. **`node:sqlite` instead of `better-sqlite3`.** It ships with Node, so there is no native compile step and no need for C++ build tools on Windows. It is synchronous, which suits a single-process API whose queries take microseconds. Tags are a JSON column filtered with `json_each()`, which is simpler than a join table at this scale.
3. **Writes go over REST; Socket.IO only pushes.** Validation and persistence live in one place. The socket layer is a small `NoteEvents` interface (`created`, `updated`, `deleted`) injected into the controller, so tests can swap in a recorder.
4. **Events are emitted only after a successful database write.** A failed request (400 or 404) never broadcasts. This is tested.
5. **Search and filtering run in the client.** The client already holds every note (it needs them for real-time updates), so filtering locally makes search instant without a request per keystroke. The API supports the same filters (`?q=&tag=&pinned=&sort=`) for other clients.
6. **An idempotent reducer prevents duplicates and stale overwrites.** See §4.
7. **PDF is drawn from the Markdown structure.** Content is parsed to an AST with the same remark parser the preview uses, then laid out as headings, bullets, numbered items, quotes and shaded code blocks. A screenshot of HTML would be blurry and harder to read.
8. **Heavy code loads on demand.** jsPDF and the editor (with the Markdown renderer) are lazy-loaded chunks, so the first page load stays small.

---

## 4. How the frontend talks to the backend

```
 Browser tab                                   Server (one port)
 ───────────                                   ─────────────────
 useNotes()
   ├─ GET /notes ───────────── initial load ─▶  Express → NoteService → SQLite
   ├─ POST/PUT/DELETE /notes ── writes ──────▶  validate → write → emit event
   │     (header X-Client-Id: <tab id>)                     │
   │◀──────────────── HTTP response (applied at once) ──────┤
   │                                                         ▼
   └─ socket.io ◀──── note:created / note:updated / note:deleted ── io.emit (to ALL tabs)
```

- In development the browser only talks to Vite (`:5173`). Vite **proxies** `/notes` and `/socket.io` (including WebSocket upgrades) to Express (`:4000`), so CORS never comes up. In production Express serves everything from one origin.
- `services/api.ts` is a typed `fetch` wrapper. It turns error responses (`{ error: { message, code, details } }`) into an `ApiError`, and the UI shows the message as a toast.

### How real-time sync works

1. Every tab generates a random **client id** when it loads and sends it as `X-Client-Id` with each write.
2. After a successful database write, the server broadcasts to **every** connected socket. The payload includes `sourceClientId`:
   - `note:created` → `{ note, sourceClientId }`
   - `note:updated` → `{ note, sourceClientId }`
   - `note:deleted` → `{ id, sourceClientId }`
3. Every tab feeds events into a pure reducer (`utils/notesReducer.ts`):
   - **upsert by id.** A note is never added twice, even though the acting tab receives both its HTTP response and the socket echo, in either order.
   - **ignore stale versions.** An event older than the stored note (by `updatedAt`) is dropped. The server keeps `updatedAt` strictly increasing, even for edits within the same millisecond.
   - **tombstones.** Once a note is deleted, a late update cannot bring it back.
4. Toasts like "added in another tab" only appear when `sourceClientId` belongs to a different tab.
5. **Disconnections:** Socket.IO reconnects automatically with backoff. The sidebar shows *Live sync on*, *Connecting…* or *Offline — reconnecting*. **After a reconnect the tab fetches the full list again**, so nothing missed while offline is lost.
6. **Editing conflicts:** if the note open in the editor changes in another tab, a banner offers *Load latest*. If it is deleted in another tab, the editor closes with a message.

---

## 5. Security

- **Untrusted HTML is never rendered.** `react-markdown` builds React elements and never uses `innerHTML`. A small remark plugin (`utils/remarkHtmlAsText.ts`) turns any raw HTML in a note into plain text, so `<script>alert(1)</script>` is displayed, not run.
- **Sanitising as a second layer:** `rehype-sanitize` (GitHub's allow-list) runs on the output.
- **Safe URLs:** links allow only `http:`, `https:`, `mailto:` and relative URLs. `javascript:`, `data:` and `vbscript:` are blocked, including disguised forms such as `JaVaScRiPt:` or `java\tscript:`. Images must be absolute `http(s)` URLs and load with `referrerpolicy="no-referrer"`. External links get `rel="noopener noreferrer nofollow"`.
- **Card previews** are plain text rendered by React, which escapes them.
- **Server:** strict Zod validation (unknown fields are rejected), a 1 MB body limit, parameterised SQL everywhere (`LIKE` wildcards are escaped as well), Helmet security headers with a Content-Security-Policy, and a CORS allow-list.
- Content is stored as written. Escaping happens when it is displayed, so a note containing code samples such as `<div>` keeps them intact.

---

## 6. REST API

Base URL: `http://localhost:4000`. Every error has the shape `{ "error": { "message", "code", "details"? } }`.

| Method | Path | Description | Success | Errors |
| --- | --- | --- | --- | --- |
| `POST` | `/notes` | Create a note | `201` + note, `Location` header | `400` validation or bad JSON, `413` too large |
| `GET` | `/notes` | List notes (pinned first) | `200` + array | `400` bad query |
| `GET` | `/notes/:id` | Get one note | `200` + note | `404` |
| `PUT` | `/notes/:id` | Update any subset of fields | `200` + note | `400`, `404` |
| `DELETE` | `/notes/:id` | Delete a note | `204` | `404` |
| `GET` | `/health` | Liveness check | `200 {"status":"ok"}` | |

**Body fields** (POST/PUT): `title` (required on POST, 1–200 characters, trimmed), `content` (string, up to 100k characters), `tags` (string array, up to 20, each up to 32 characters, normalised), `colour` (`default`, `rose`, `amber`, `lime`, `emerald`, `sky`, `violet` or `slate`), `pinned` (boolean). `id`, `createdAt` and `updatedAt` are set by the server and rejected if sent. PUT accepts any non-empty subset of the fields, so `{ "pinned": true }` works.

**Query parameters** (GET /notes): `q` (search text), `tag` (repeat it or comma-separate; the note must have all of them), `pinned=true`, `sort=updated-desc|updated-asc|created-desc|created-asc|title-asc`.

Examples:

```bash
curl -X POST http://localhost:4000/notes -H "Content-Type: application/json" \
     -d '{"title":"Hello","content":"**Markdown**","tags":["work","ideas"],"colour":"sky"}'
curl "http://localhost:4000/notes?q=hello&tag=work&sort=created-asc"
curl -X PUT http://localhost:4000/notes/<id> -H "Content-Type: application/json" -d '{"pinned":true}'
curl -X DELETE http://localhost:4000/notes/<id>
```

---

## 7. Testing

```bash
npm test             # backend + frontend unit/integration tests (Vitest)
npm run test:e2e     # browser tests (Playwright); starts its own isolated servers
npm run typecheck    # TypeScript, both packages
npm run lint         # ESLint, both packages
npm run check        # typecheck + lint + unit tests
```

The end-to-end tests start their own API on port 4555 and web server on port 5555, with a separate database (`server/data/e2e.db`), so they never touch your notes and can run while `npm run dev` is running. On Windows they use the installed Microsoft Edge. On other systems, run `npx playwright install chromium` once and set `PW_CHANNEL=` (empty) to use the bundled Chromium.

### Test results (last run)

| Suite | Tests | Result |
| --- | --- | --- |
| Server: API (supertest) + Socket.IO integration | 41 | ✅ all passing |
| Client: reducer, filters, URL safety, Markdown/XSS, formatting, exports, editor, card | 74 | ✅ all passing |
| End-to-end (Playwright, Edge): desktop + mobile | 15 | ✅ all passing |
| `tsc` (both packages) / ESLint | | ✅ 0 errors |

### The 17 lab scenarios and where they are covered

| # | Scenario | Automated coverage |
| --- | --- | --- |
| 1 | Create a note with a valid title | API, editor component, e2e |
| 2 | Create without a title | API (400 for missing, empty or whitespace title), editor, e2e |
| 3 | Multiple tags | API (normalising, de-duplicating), editor, e2e |
| 4 | Edit an existing note | API (`createdAt` kept, `updatedAt` bumped), e2e |
| 5 | Delete an existing note | API, e2e (with confirmation dialog) |
| 6 | Delete a nonexistent note | API (404, including deleting twice) |
| 7 | Pin / unpin | API, card component, e2e, cross-tab e2e |
| 8 | Search | API (SQL search, literal wildcards), `filterNotes`, e2e |
| 9 | Filter by tags | API, `filterNotes`, e2e |
| 10 | Pinned notes first | API, `filterNotes`, e2e |
| 11 | Persistence after refresh | API (close and reopen the database file), e2e (page reload) |
| 12 | Two-tab live sync | Socket.IO integration (polling and WebSocket), e2e with two browser contexts, offline catch-up |
| 13 | Markdown preview | `MarkdownPreview` tests, editor test, e2e |
| 14 | Unsafe HTML | `MarkdownPreview` XSS tests, `safeUrl` tests, card test, e2e (no script runs, no `img`/`script` elements) |
| 15 | Export note as PDF | `exportPdf` tests (valid `%PDF`, pagination), e2e download |
| 16 | Export all as Markdown | `exportMarkdown` tests, e2e download and content check |
| 17 | Mobile responsiveness | e2e on a Pixel 7 viewport: no horizontal overflow, drawer, touch-target sizes, full-screen editor |

### Manual two-tab check

1. Run `npm run dev` and open http://localhost:5173 in **Tab A** and **Tab B**. Both should say *Live sync on* in the sidebar.
2. Create a note in Tab A. It appears in Tab B straight away, with a toast.
3. Edit it in Tab B and save. Tab A updates.
4. Delete it in Tab A. It disappears from Tab B.
5. Stop the server (Ctrl+C), make no changes, then start it again. Both tabs reconnect and sync again.

---

## 8. Known limitations

- The PDF export uses jsPDF's built-in fonts, which cover Latin-1 only. Emoji and non-Latin scripts in a PDF are replaced with `?`. The Markdown export and the app itself fully support Unicode.
- There are no user accounts: everyone who can reach the server shares one set of notes. Authentication would be the next step before deploying publicly.
- When the same note is edited in two tabs, the last save wins. The editor warns you when the note changed elsewhere and offers to load the latest version.
