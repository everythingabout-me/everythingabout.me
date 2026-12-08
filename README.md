# everything about me

A personal data base: **an email-backed account system + a file layer + one self-organizing stream**.
Accounts, sessions, the directory tree, attributes, search, and the stream live in Postgres; file bytes live in
Tencent Cloud COS.

Frontend and backend are split: **a Go backend (net/http) + a React frontend (Vite + React Router)**, with no
Next.js.

File transfers follow the [transfer protocol](docs/design/transfer-protocol.md). Classes A (`presigned-parts`)
and C (`relay`) are implemented; class B (`resumable-session`) has its contract and configuration skeleton but
no cloud-drive driver yet:

```
Class A:    client --presigned part PUT / read GET--> object store (unpublished multipart)
Class B:    client --session PUT / download link--> cloud drive (provider upload session at the destination)
Class C:    client --part PUT / content GET--> application --> Local or native COS/S3
All:        client --create/sign/commit/grant--> application API; only the server commit publishes
```

Commit verifies provider state, performs the publishing call once and settles the index/result; it does not
assemble and reupload the entire file. Unknown native effects remain guarded. The browser queue lives only in memory for the current Files
page/document: folder navigation preserves it, while refresh/close discards it without failed-task restoration or
File reselection. A browser-native beforeunload warning is registered while queued, waiting, uploading or
finalizing tasks remain.
Durable server sessions and accepted Operations continue under their existing recovery/expiry rules. Clients
that retain session identity and source bytes can use the resumable API independently of this browser behavior.
Every queued file starts at once and their parts share one global pool of eight concurrent requests; the file the queue
is on takes as many of the eight as it has parts to fill, and later files join on the slots it leaves.
Serving order is the order the list shows — folders first, then name — and parts ascend inside a file, so the row at the
top finishes first, then the next.
A file waiting its turn behind the queue is queued, even though its session is open, because it has sent nothing.
A file that already sent bytes and then waits keeps its uploading status and names the wait: a status that moves
backwards reads as a restart.
See [transfer protocol](docs/design/transfer-protocol.md) for the exact boundaries.
Object connections need no bucket versioning: revisions use current-object ETags and operation-specific
conditions. COS ignores PUT If-Match, so admitted replacement rechecks ETag under gateway coordination;
external writers are not globally fenced. Upload, replacement, folder creation, move, copy and deletion are
available on admitted roots. Reads are validated but not version-pinned.

## Accepted storage architecture

The [architecture](docs/design/storage.md) defines two layers: a unified API consumed by every app,
and storage drivers for local filesystems, S3/COS, cloud drives, WebDAV, and NAS. Every control request uses
one configured origin: `https://everythingabout.me` when hosted, or the operator's domain/LAN endpoint when
self-hosted. Bytes leave that origin only in classes A and B, through grants scoped to one upload session or
one file. No provider SDK or signing secret reaches clients.

The [new file API](docs/api/api.md) and [driver contract](docs/design/storage-driver.md) are clean-slate
specifications with no legacy-client compatibility requirement. The actual storage retains complete native
folders, original accepted filenames and raw file contents below the user root. Users can leave through
ordinary filesystem tools, rclone or provider tools without the database or an Everything export. Postgres
indexes that tree and adds application metadata. Native directory operations are preferred; object-store
folder moves still cost one provider-side copy/delete per file, but the bytes never pass through the service
(a single conditional copy, or conditional part copies above 5 GiB). Durable journals reconcile backend
changes and index updates.
Page metadata, folder listings, search and indexed usage read Postgres directly, without synchronous COS/storage
lookups. Content and mutations still access real storage; external edits appear after index synchronization.
Existing reconcile/import is additive and does not prune externally deleted entries.

The accepted [stable identity amendment](docs/design/file-identity.md) gives every file/folder and root a
persisted service UUID. The same endpoints accept ID or direct path, with no preliminary ID lookup required.
Metadata adds id/parentId while retaining path/parentPath; concealed parents are redacted. Move and content
replacement retain IDs; copy and delete/recreate allocate fresh IDs. Files/folders share one unique native
sibling namespace. IDs still require owner/current path-scope authorization. Canonical parent/name links,
dynamic current paths and eligible Local native tree movement are implemented. Disposable Postgres, full
Go/client and built-SPA Chrome acceptance passed; targeted race checks passed. A native Local non-growing folder move captures one root effect without descendant identity
rewrites. Longer/deeper destinations and flat object moves retain finite fallback; dynamic ancestry/search
costs remain depth-sensitive.

[First-phase change tracking](docs/design/file-changes.md) adds recursive lastChangedAt/changeToken, durable
ordered facts, immutable indexed snapshots, incremental pull, seven-day SSE subscriptions and owner-only audit.
Snapshots are synchronous and bounded to 100,000 entries/64 MiB/25 seconds, with 24-hour lifetime; large/slow
materialization fails explicitly, without an asynchronous snapshot Operation. SSE is a wakeup; pull checkpoints
provide recovery. Webhooks and automatic retention scheduling are deferred. Change rows default to 90-day
expiry; explicit pruning exists but is not automatically scheduled.

| Unified file contract | Interface / status |
|---|---|
| All file clients | `/api/files`: one ID-or-path API for Web, iOS, Android, CLI and third parties |
| Authentication | Explicit Bearer, or session cookie; Origin + session-bound CSRF required for mutations |
| Metadata and listing (ID/path implemented) | `GET /api/files?path=/...` or `?id=<UUID>`; same selectors for `/list` |
| Search and principal | `GET /api/files/search`; `/api/files/me`; `/api/files/capabilities` |
| File content (ID/path implemented) | `GET/HEAD /api/files/content?path=/...` or `?id=<UUID>`: class C same-origin streaming, safe single ranges; `POST /api/files/downloads` issues class A direct read grants. HEAD works on every class |
| Mutations (admitted roots) | Verified baseline and explicit capability evidence; upload/replace/folder/move/copy/delete |
| Long operations | `.../operations/{id}` and `/cancel`: durable progress, partial effects, recovery |
| Uploads (admitted roots) | POST/GET `.../uploads`; GET/DELETE `.../uploads/{id}`; POST `.../parts/sign` (class A); PUT `.../parts/{number}` (class C); GET `.../parts` (class A provider listing or class C receipts); POST `.../commit` (server-only publication + index) |
| Storage tree | Native reads and admitted Local writes; eligible folder rename is one native root effect |
| Incremental state (R4/R5) | Immutable change-snapshots; changes pull with policy-bound opaque checkpoints |
| Notifications (R5 first phase) | Durable ID/path file/folder subscriptions and bounded SSE availability events |
| Owner audit (R4) | GET /api/audit with owner cookie; captured file access and effect attribution |

CDN/regional gateways and NAS connectors are internal deployment choices. Self-hosting can run in one process
without a CDN.

Each storage connection selects one [transfer class](docs/design/transfer-protocol.md) from those its driver
supports. Class A (`presigned-parts`, COS today) signs part URLs in renewable windows, binding exact length but
no digest, and issues direct read grants with a separate GetObject-only identity; class B
(`resumable-session`, OneDrive/Google Drive/Dropbox/Box) is defined but has no driver yet; class C (`relay`)
receives bytes in the application and serves content through the same origin. Classes A and B never carry file
bytes through the application, for reads or writes, and a transfer never falls back to another class. In every
class only the server commit publishes. Geometry is advertised per session; the default for A and C is 16 MiB
parts with eight concurrent requests, and class B follows provider rules. Receipts label provider-listed
lengths, provider digests and server-computed SHA-256 distinctly.

Writes stay behind an owner baseline. Validate and import the native index, then run
`eam storage-admit --owner-id UUID --writers-quiesced --evidence /secure/proof.json` for every owner that
already holds content, with `--physical-bytes` and inventory evidence for object connections. What a store
promises about writes is not part of this: it comes from the store's **product** (`aws-s3`, `cos`, `minio`,
`rustfs`, `local`), whose capabilities live in `backend/internal/storageproduct` with their reasons. The only automatic baseline is the zero one for a brand-new owner
whose index, accounting and native root are all provably empty and whose spool holds no non-terminal intent
record; a settled record from a previous lifetime is evidence that no effect can still land and does not
disqualify it. Every other missing or mismatched baseline, and every writer revocation, stays operator-only.
Object connections use current-object ETag revisions with native conditions; COS ignores `If-Match`, so a
replacement there goes through a multipart session whose parts stay unpublished until this service completes
them, and no bucket versioning is required. `STORAGE_BACKEND=local` or `s3` starts without COS configuration.

Server startup requires a stable `APP_SECRET` and an explicit `APP_ENV` (`development` or `production`, no default); production also requires explicit SES credentials. Configure
`FILE_COOKIE_ORIGINS` for cookie mutations and credentialed CORS; GET `/api/files/me` bootstraps its
session-bound CSRF token.

## Stack and layout

| Path | Contents |
|---|---|
| `backend/` | Go 1.26+. Standard library `net/http` (Go 1.22 routing patterns), pgx, Tencent Cloud COS SDK. |
| `web/` | React 19 + Vite + React Router (data router / loader). |
| `site/` | Astro static site for the public app data-export documentation at `/apps` (see below). |
| `sql/` | Migrations run in filename order. |
| `email-templates/` | Reference SES verification code email templates, English and Chinese (sign-in / sign-up / email change share one per language). |
| `docs/` | Design drafts and screenshots. The stream design is in [`docs/design/timeline.md`](docs/design/timeline.md). |

The backend is one binary that serves both the JSON API and the built frontend:

```bash
make build          # build web/dist, then compile bin/eam
./bin/eam server    # production: / serves the SPA, /api/* serves the API
```

A class-A connection needs a bucket CORS rule for the application origins (see
[transfer protocol §11](docs/design/transfer-protocol.md#11-deployment)). Class A signs part and read URLs with
the connection's provider credential, which stays server-side, and the URL is the provider's own: bytes go
from the client to the store, not through this service. Every object product is class A; only a local root
relays. Class B is rejected until a cloud-drive driver advertises it. All control requests stay on
`eam server`, and no edge function or extra upload machine is required.

In development the frontend runs on Vite (5173, proxying `/api` to 8080) and the backend runs on Go (8080):

```bash
make dev
```

## User system

- **Email code sign-in and sign-up are merged**: enter an email → receive a code → existing accounts sign in, missing accounts are created on the spot. By default there is no password either.
- **A drive address names no account**: every signed-in person sees their own tree at `everythingabout.me/files/…`, and the session is what says whose tree it is. Two accounts' paths therefore collide on purpose — they are private, disjoint trees rather than pages of one public site, which is the point: nothing about a URL suggests your files are published under a name anyone can visit.
- Every account has a **unique, immutable `users.id` (a UUID)** as its internal identity; users never need to care about it, and on screen the email is the only identifier. Changing the email leaves the id and file ownership untouched.
- Passwords are **optional**: settings lets you set, change, or remove one; once set, sign in at `/login?mode=password` (the login page does not show the password entry). Passwords are salted and hashed with Go's `scrypt`, and **the format is exactly the same as before the rewrite** (`scrypt$N$r$p$salt$hash`), so old passwords keep working.
- The session is an httpOnly cookie (`eam_session`); the database stores only the token's SHA-256, and it expires after 30 days by default. The token format also matches the old version, so existing sessions survive the migration.
- Files are isolated by `owner_id`, and each user gets a separate prefix in COS, `drive/<userID>/`, so different accounts can have paths with the same name.
- `/settings` (the General section) lets you change the email (which takes **two verification codes, one for the current address and one for the new one**) and set or remove a password; it only shows the email and the signup date.
- **A password change or an email change ends every other session** and keeps the one that made the change: the rows deleted are the account's `sessions` rows except the cookie sending the request. A reused or stolen cookie stops working at the moment the owner recovers the account, instead of surviving until it expires.
- Registration is open by default; on a personal instance, once you have registered yourself it is worth putting `ALLOW_REGISTRATION=false` in `.env` and restarting.

## Why not "just use S3"

S3 can only list by prefix, cannot search, and has no tags. The `nodes` table fills that layer in:
it is an **index**, not a copy — object bytes only ever live in COS.

## Layout conventions

| Prefix | Purpose |
|---|---|
| `drive/<userID>/` | User-visible files; the key is the real path |
| `_inventory/` | COS inventory output (optional) |

The key sits directly on the path (`drive/<userID>/Photos/2024/a.jpg`), which means:

- you can drop files straight into the bucket with `coscli` / `rclone`, run `reconcile --owner` once, and they show up on the site;
- if you stop using this site one day, a `coscli sync` pulls down the complete directory structure without running any program;
- deleting an account cascades the index away in the database, but the COS objects must be cleaned up by prefix yourself.

## The UI

- **Bilingual**: the locale follows the system/browser preferred language (`zh` → Chinese, everything else → English) with no language switcher; the stream's months, card subtitles, and relative times follow it too
- Sign-in (sign up is merged into it) and settings follow the system light/dark setting
- `/files` is the file browser, opened at the root of the tree, and it is the app's home: the site is about this person's data, so the drive is one step from the front page. `/` redirects there
- `/stream` is a flat event stream: one card is one event (a photo / a sentence / a group of numbers / an app's own HTML), with no year or month headings and no statistics
- Folders below the root are the URL (`/files/Photos/2024`), with breadcrumbs, relative times, type icons and hover actions
- Every file has its own page at `/files/<path>` and a stable link at `/f/<id>` (copy link names the entry, not the path, so it survives a rename), built like a folder page (same header, breadcrumbs and title block): an inline preview for images, PDF, Office (docx / xlsx / pptx), plain text and source code, audio and video, plus type, size and timestamps;
  the viewer ([open-file-viewer](https://github.com/xushanpei/open-file-viewer)) plus pdfjs go through `React.lazy`,
  so nothing downloads on first paint and a single chunk (~196KB gzip) is fetched when you open one, with the per-format renderer loading on top of that; formats without a preview still offer a download.
  The open file also has arrows over the viewer (and ← / → on the keyboard) that step to the previous or next
  file of the same folder in the listing's order, so a folder of photos is browsed without going back to the
  list; stepping replaces the history entry, so Back still returns to the folder. Folders are not in that walk.
  The neighbor's page and, for images, its bytes are fetched while the current file is open (`PRELOAD_BEHIND`
  and `PRELOAD_AHEAD` in `FilesPage.tsx`, one each way), so a turn renders from memory instead of waiting for
  a read grant and a download
- A ZIP is previewed as its contents: the entry list comes from two ranged reads of the archive's directory, and selecting a file inflates just that entry into the same plugin chain, so a photo or a document inside a `.zip` looks like the same file on its own. A nested `.zip` is drilled into with a breadcrumb; entries that cannot be previewed still download individually. [docs/design/zip-preview.md](docs/design/zip-preview.md) records why this is parsed in the browser instead of the server
- A compressed single file (`.gz`, `.zst`, `.zstd`) is previewed as what it holds: the stream is inflated in the browser and the inner file is rendered under its own name through the same plugin chain — or the archive browser, for a `.zip.gz` — so `session.v4.jsonl.zstd` opens as the JSONL it is, with the compressed size, the inner name and the caps stated in the panel. [docs/design/compressed-preview.md](docs/design/compressed-preview.md) records why this is parsed in the browser, why Zstandard costs the one small dependency in that chunk, and where the memory bounds come from
- Drag / multi-select upload: placeholder rows appear immediately, with a queue, progress, and speed, cancelable, retryable on failure; `/` focuses search. Selecting a file again after refresh/close starts a new upload without extra confirmation for an abandoned open session. An active upload in another cooperating same-origin tab in the same browser produces an inline retryable conflict, with no popup.
- Folder uploads: drag folders or choose **Upload → Upload folder** to retain the selected root and nested paths. The list shows only immediate children throughout upload; each folder summarizes selected descendant file counts, confirmed files, bytes and percentage. Pending folders are navigable, completed rows lose their progress bars, and folder actions cancel/retry the remaining descendants. Dragged folders also preserve empty directories; the browser folder picker only exposes directories containing files. Existing directories merge, while replacing files requires confirmation.
- The upload queue and selected Files remain in memory during folder navigation within the current Files page/document. Refresh/close discards the queue; reopening starts empty, without restored failed tasks or File reselection. A browser-native beforeunload warning is registered while queued, waiting, uploading or finalizing tasks remain. Same-page retries retain idempotency keys and verify receipt hashes; cancellation reconciles the same session/Operation. No unload-time abort API is required. The current user's old `eam.uploads.v1:<owner>` localStorage record is removed without executing it; owner-scoped pending delete identities remain independent. Durable backend recovery/expiry and accepted Operations continue unchanged. Apply all forward migrations, including `024_file_uploads.sql`, before starting the new binary.
- Search matches both the filename and the full path, and each result shows its directory on the right
- New directories use an inline input, and deletion has a confirmation dialog (it is permanent)
- One shared top bar on every page and in every session state: the brand, the Import link, and the account slot. Signed in, the brand goes to the drive root (`/files/`) and the slot is the account chip (which opens settings); signed out, the brand goes to the public home (`/`) and the slot is sign-in. The sign-in page keeps the same bar with the slot empty, because its form is the action. File search and upload stay in the page body
- `/settings` is one page with a left section list and the selected section on the right: **General** (the account, its email and password, sign out), **Connect** (apps, tokens, save links, recent activity), **Storage** (providers, backups, index sync)
- The current folder or file is the URL itself (`/files/...`), so you can refresh straight into it; a copied `/f/<id>` link redirects to wherever that entry lives now, and old `/drive?path=...` links redirect
- Frontend routes: `/` (public home: what the product is, the way into the drive, and the app docs), `/apps/` (public export guides, built by `site/` — a real page, not an SPA route), `/privacy` and `/terms` (public legal pages), `/files` (file browser at the root), `/files/<path>` (folder or file detail), `/f/<id>` (stable entry link), `/stream` (timeline, URL only), `/open?url=` (the `web+eam://` handler), `/settings` (General), `/settings/connect`, `/settings/storage`, `/login` (code sign-in, `?mode=password` goes straight to password sign-in); old `/drive?path=...`, `/account` and `/connect` URLs redirect too. Signing in lands in `/files`, not on the public home
- **Addresses outside the browser**: `web+eam:///files/<path>` is what a browser can register (Settings → Connect → Register; the HTML rule only allows custom schemes that start with `web+`), and `eam:///files/<path>` needs a native bundle because the OS resolves schemes through LaunchServices, not a web page. [scripts/eam-scheme](scripts/eam-scheme/README.md) builds that bundle for macOS

## Public pages

`/` is the public home: what the product is, a way in (sign in, or open the drive when the session
already exists), and the app export docs. `/apps/`, `/privacy` and `/terms` are public too. None of
them requires a session; `/files`, `/stream` and `/settings` do, and a signed-out visit to those
redirects to `/login` (signing in lands in `/files`).

Why `/` is not a redirect to `/files`: the site's only entrance used to be `/login`, so a stranger —
or a crawler following a `/apps` link — never saw the product or the public docs. A login form is not
a front page. The drive keeps its own address and still lives entirely behind the session; nothing
about the tree is published by this change.

## Public app documentation (`/apps`)

`/apps` is a public catalogue of "how do I get my data out of app X" guides, one page per app, built by
`site/` (Astro) and served by the same Go process out of `web/dist/apps`.

- **Why a separate build**: the pages exist to be read without JavaScript. Crawlers and assistants mostly
  do not execute JS, so an SPA route would publish an empty shell under a canonical URL. Astro emits plain
  HTML, and a doc page ships no client JavaScript at all.
- **Same chrome as the app**: `site/src/styles/site.css` imports `web/src/styles/tokens.css`, and
  `Base.astro` mirrors the SPA's `AppHeader` and `SiteFooter` (same 56px bar, brand mark, one Import link,
  one drive action, same footer links). The mirror is kept by hand because those pages must render with
  JavaScript off; a static page also cannot know the session, so its action is always the drive and its
  brand goes to `/` — the drive button is right beside the brand for a signed-in reader.
- **Why it merges into `web/dist`**: one origin, one sitemap, one deploy. `make build` runs Vite first
  (it empties `dist`) and `docs-build` second, copying `site/dist` over it. `make docs-build` refuses to run
  before `web/dist` exists rather than producing a tree the next build deletes.
- **One file per app**: `site/src/content/apps/<slug>.md`. The frontmatter is the document model — steps,
  outputs, gotchas, sources, `updatedAt`, `exportability` (`full` / `partial` / `none`) and `icon` — and the
  HTML page, the Markdown twin (`/apps/<slug>.md`), the HowTo JSON-LD, `llms.txt` and `sitemap.xml` are all
  rendered from it, so they cannot disagree.
- **One page per app, not one per export route**: Gmail, Google 相册, Google 云端硬盘, Google 日历 and
  YouTube each have their own page although all five are the same Takeout flow. People look for the app they
  used; the shared route is a fact inside each page, not the unit of the catalogue. `related:` links the
  family without ranking the route above the app.
- **Icons** come from [thesvg](https://thesvg.org): `scripts/icons.mjs` resolves each doc's `icon` name to
  `public/apps/icons/<icon>.svg` and fails the build when the package does not have it. White-only marks fall
  back to the package's `mono` variant, because the tile behind every icon is light in both themes.
- **The build is the quality gate**: the zod schema rejects a doc without steps, outputs, a gotcha or a
  source, and a doc that lists a platform with no step written for it; `site/src/lib/catalog.ts` fails the build on two docs with the same step list or a clashing name
  or alias, and warns when one step text is reused across five or more docs. That is what keeps a few
  thousand pages from being one page with the names swapped — the pattern search engines treat as scaled
  content abuse.
- **Search**: `/apps/` searches `/apps/search.json`, a flat index of every doc's steps, outputs and
  gotchas built from the same collection and fetched on the first keystroke. It matches the Chinese name,
  the English aliases (`gmail`, `photos`, `drive`), pinyin in the three shapes people type (`beiwanglu`,
  `bei wang lu`, `bwl` — generated at build from name and aliases only) and the body text. It is one file on purpose —
  no search service, and no runtime dependency on Go — but the build logs its size (about 1 KB per doc);
  past a few megabytes it should be sharded by category instead of grown.
- **Writing a doc**: `make dev` runs the docs dev server with the app and proxies `/apps` from the
  SPA, so `/apps/` is live at :5173 and a saved doc shows on the next refresh; `cd site && npm run dev`
  alone previews at :4321. `make test` builds the site too, so a bad doc fails before a deploy.

## Getting started

Prerequisites: **Go 1.26+**, **Node 22.23+** (for building the frontend and the docs site), and a Postgres.

```bash
cp .env.example .env      # fill in DATABASE_URL / APP_SECRET / selected storage backend (APP_ENV is pre-set to development)
make install              # go mod download + npm install (web and site)
make migrate              # create tables: nodes / users / sessions / email_codes
make check                # self-check: database / selected storage / mail configuration
make dev                  # backend :8080 + frontend :5173 + docs on :4321 (/apps is proxied)
```

Open http://127.0.0.1:5173, enter your email, and receive a code; the first verification creates the account
automatically. Without SES configured in development, the code is printed in the backend terminal that
`make dev` runs and is also filled into the login page for you.

You can also run it in two terminals:

```bash
cd backend && go run ./cmd/eam server   # API + static files
cd web && npm run dev                   # Vite dev server
```

> Backend commands read the repo root's `.env` automatically (searching up to three directories up from the current one), so you never export by hand.
> After `make build`, `./bin/eam server` runs the whole site in one process: Go serves `web/dist` as an SPA and falls back to `index.html` for unknown paths.

### Sign-in / sign-up verification codes (Tencent Cloud SES)

Sign-in, sign-up, and email changes all share the same 6-digit email verification code. With SES configured it sends real mail; **without SES**, development prints the code to the server log and fills it into the login page, while production refuses to send at all.

> In development (`APP_ENV=development`) the code is returned straight to the browser, so never expose a development server to the public internet.
> `APP_ENV` is required and has no default: a missing or unrecognized value stops the process at startup with a message naming the variable. `make dev` supplies `development`; a deployed host must set `APP_ENV=production` itself, which adds Secure to cookies and refuses to send codes without SES.

1. Verify the sending domain / sender address in the Tencent Cloud SES console (including SPF and DKIM).
2. Create the verification code template. `email-templates/` has ready-to-paste copies in both languages:
   `sign-in-code.en.txt` / `.en.html` (default) and `sign-in-code.zh.txt` / `.zh.html`.

   Note the template ID. Sending through the SES API requires a template (the `Simple` field is deprecated).
3. Fill in `.env`:

   ```bash
   SES_SECRET_ID=<mail-subaccount-id>
   SES_SECRET_KEY=<mail-subaccount-secret>
   SES_REGION=ap-guangzhou
   SES_FROM_EMAIL_ADDRESS="Everything About Me <noreply@yourdomain.com>"
   SES_TEMPLATE_ID=123456          # default (English) template
   SES_TEMPLATE_ID_ZH=123457       # optional: Chinese template
   SES_TEMPLATE_VAR=code
   SES_SUBJECT=Everything About Me verification code
   SES_SUBJECT_ZH=Everything About Me 验证码
   # Explicit SES credentials do not inherit COS keys.
   ```

   Keep the template body generic (see `email-templates/sign-in-code.en.txt`) and do not hard-code "sign-up" into it; otherwise sign-in and email changes would also receive sign-up wording.
   The verification email also **does not distinguish sign-in from sign-up**: the backend can tell whether an address is already registered when it sends a code, but baking that into the email would leak whether an account exists for that address, so one template serves all cases.

4. For the dedicated SES sub-account key, attach a policy that grants **only send permission** to that sub-user (CAM → Users → Attach policy; or create a custom policy → create by policy syntax):

   ```json
   {
     "version": "2.0",
     "statement": [
       {
         "effect": "allow",
         "action": ["ses:SendEmail"],
         "resource": ["*"]
       }
     ]
   }
   ```

   If that SecretId is a root account key it already has permission and needs no extra policy; but root keys are far too broad, so switch to a sub-account. The preset `QcloudSESFullAccess` policy works too, it is just broader.

The template variable name must match `SES_TEMPLATE_VAR`; `SES_SUBJECT` sets the subject of the default
(English) email. The backend picks the language per request from the browser's `Accept-Language` header:
`SES_TEMPLATE_ID_ZH` / `SES_SUBJECT_ZH` are used when configured, and English is the fallback. Keep the
template variable identical in both templates.
Codes expire after 10 minutes, allow at most 5 attempts, and issuing a new code invalidates the old one automatically.

### Upgrading from an older version (claiming existing files)

Data from before the multi-user change has an empty `owner_id` and does not automatically show up in any account. Sign in with a verification code (which creates the account automatically), then run:

```bash
cd backend
go run ./cmd/eam claim --email you@example.com --dry-run   # first see which objects would move where
go run ./cmd/eam claim --email you@example.com             # the real claim
```

It copies COS objects from `drive/<path>` to `drive/<userID>/<path>`, rewrites the keys and `owner_id` in the
database, and then deletes the old objects (`--keep-source` keeps them). For a lot of data, move it directory by
directory with coscli first, then run `reconcile --owner you@example.com`.

**Migrating from the Next.js version touches no data**: the schema, COS keys, password hashes, and session tokens are all unchanged, so just start the new `eam` binary and users do not have to sign in again.

### Storage products and their promises

Clients use the application origin for every control request; bytes leave it only in classes A and B. Provider
credentials stay server-side. A connection names its **product** — `aws-s3`, `tencent cos`, `minio`, `rustfs`
or a local root — and the product decides the byte path and the write guarantees: conditional create, conditional
PUT, atomic publication, multipart upload and form post. See
[storage-driver](docs/design/storage-driver.md) and `backend/internal/storageproduct`. A class-A connection
additionally requires the bucket's CORS rule. Unsupported image conversions use authorized raw content or placeholders.

## Loading terabytes of data the first time

Do not use web upload. Put the data straight into the bucket with the official CLI:

```bash
coscli cp -r ~/Pictures cos://your-bucket-1250000000/drive/<userID>/Pictures
cd backend
go run ./cmd/eam reconcile --owner you@example.com --dry-run   # first see how many rows it would write
go run ./cmd/eam reconcile --owner you@example.com
```

At millions of objects, switch to a COS **inventory** to avoid the request fees of a full List:

```bash
go run ./cmd/eam reconcile --owner you@example.com --inventory ./inventory.csv
```

On a 111,750-entry index the import costs 4m45s and `--dry-run` 1m17s; the native walk adds one listing per
folder on top (about 16 minutes for that drive against COS). The import is one index probe and one upsert per
entry — it does not grow with the drive's depth or with the size of the tree outside the owner.

`reconcile` adds new entries and updates observed metadata (including size/etag). Add `--sync` to make the
index equal the tree: entries the native tree no longer has are removed, and each removal leaves a
`file.deleted` / `native_absent` audit record plus a deleted change fact. The native tree is authoritative, so
`--sync` is what makes the index a faithful view of it; it scans only the given user's prefix and never deletes
native objects.

## Deletion

Deletion is permanent: the object and the index go together, with no trash. The web UI asks for confirmation
first; in the unified API, recursive directory deletion requires explicit `?recursive=true`.

> Upgrading from an older version: if the database still has rows with a non-null `deleted_at`, run
> `eam purge --days 0` once with the old binary to delete the objects too, then run `migrate`. The migration
> removes that column for good.

## API

### The public API (for third-party apps / scripts / AI agents)

The unified authenticated file API serves browser and Bearer clients at `/api/files`; see
[its contract](docs/api/api.md) and the [transfer protocol](docs/design/transfer-protocol.md).

```bash
# first issue a token for an app that can only touch Apps/badminton
cd backend && go run ./cmd/eam token create \
  --email you@example.com --name badminton --prefix Apps/badminton

# after that it is just plain HTTP
curl -G -H "Authorization: Bearer eam_..." --data-urlencode 'path=/Apps/badminton' \
  https://your-host/api/files/list
```

Content uses `GET/HEAD /api/files/content?path=/...` or `?id=<UUID>` under the accepted amendment; the old
`/api/files/<path>` family is retired. Query endpoints require exactly one nonempty id or path; search and
capabilities alone default to the authorized root when both are absent. JSON EntrySelector is `{id}|{path}`;
Destination is `{path}` or `{parent:{id}|{path},name}`. These identity forms and first-phase changes/audit
resources are implemented and integration-verified on disposable roots; targeted race checks passed.
Account/Connect retain their
existing separate endpoints and envelopes.

| Method | Path | Description |
|---|---|---|
| GET | `/api/files?path=` or `?id=` | Indexed metadata by either selector; no synchronous storage lookup |
| GET | `/api/files/list?path=&limit=&cursor=` (or `id=`) | The selected entry plus its indexed immediate children; owner-scoped SQL keyset pagination; a file answers with `node` and no items |
| GET | `/api/files/neighbors?path=&before=&after=` (or `id=`) | The sibling files before and after this one in listing order, nearest first, `before`/`after` each way (default 1, max 10); empty arrays at either end; a folder is `409 not_a_file` |
| GET | `/api/files/search?q=&path=&kind=&mediaType=` (or `id=`) | Authorized indexed search below selected folder; scoped opaque cursors |
| GET | `/api/files/me` · `/api/files/capabilities` | Indexed scope/usage and effective limits (id/path or visible-root default); cookie CSRF bootstrap |
| GET, HEAD | `/api/files/content?path=` or `?id=` | Class C same-origin bytes; HEAD representation headers on every class; single Range support |
| PUT | `/api/files/content?path=` or `?id=`; create via parentId/parentPath + name | Class C small admitted create/conditional replace; `409 session_required` on class A/B |
| POST | `/api/files` · `/api/files/move` · `/api/files/copy` | Folder destination; move/copy from EntrySelector to Destination; no target merge |
| DELETE | `/api/files?path=&recursive=true` (or `id=`) | Captured native deletion and ID retirement; explicit recursion for nonempty folders |
| GET, POST | `/api/files/operations/{id}` · `.../cancel` | Durable state/result and safe cancellation |
| POST, GET | `/api/files/uploads` | Create with destination or replace target selector; list persistent principal-bound sessions |
| GET, DELETE | `/api/files/uploads/{id}` | Compact durable status or open-session abort |
| POST | `/api/files/uploads/{id}/parts/sign` | Class A: sign a batch of part URLs (next window or renewal) |
| PUT | `/api/files/uploads/{id}/parts/{number}` | Class C immutable numbered part; server SHA-256 |
| GET | `/api/files/uploads/{id}/parts?limit=&cursor=` | Class A provider part listing; class C durable receipts |
| PUT | `/api/files/transfer/{encoded-object-key}?…` | Optional class A same-origin edge route; the application always refuses it |
| POST | `/api/files/downloads` | Batch read grants (URL or bearer), renewable on expiry |
| GET | `/api/files/media-metadata?path=` or `?id=` | Capture time, GPS position, device, size and duration a photo or video states in its own bytes; parsed on first view by ranged reads, then cached |
| POST | `/api/files/uploads/{id}/commit` | Server verifies provider state and publishes; metadata with the destination folder's `parentRevision`, or stable Operation |
| POST | `/api/files/sync` | Sync the index to the native tree (`{dryRun}`); removals are audited and emitted as deleted change facts |
| POST | `/api/files/change-snapshots` | Complete bounded synchronous metadata baseline with committed feed checkpoint |
| GET, DELETE | `/api/files/change-snapshots/{id}` | Immutable metadata pages or release retained snapshot |
| GET | `/api/files/changes?cursor=&limit=` | Authorized fixed-filter changes: items, nextCursor, hasMore |
| POST, GET | `/api/files/subscriptions` | Create/list principal-bound file/folder ID/path SSE subscriptions |
| GET, DELETE | `/api/files/subscriptions/{id}` | Inspect/delete subscription |
| POST | `/api/files/subscriptions/{id}/renew` | Extend an unexpired seven-day subscription lease |
| GET | `/api/files/subscriptions/{id}/events` | Bounded SSE wakeup, independent of consumer checkpoint |
| GET | `/api/audit?limit=&cursor=` | Owner-cookie file audit collection; no Bearer access |
| GET | `/me` | Current account, token permissions including changes/subscribe/policyVersion, usage |
| PATCH | `/me` | `{"name"}` names the connection this token belongs to (an app names itself after scanning) |
| GET | `/s/<code>` | Agent instructions: a save-link code returns the save prompt; a Connect token (`eam_...`) returns that connection's prompt, live |
| GET | `/skill` | Installable agent skill: how to find a connection, then read its live prompt at `/s/` |

All clients fetch content through a read grant or same-origin streaming, and upload through a transfer-class
session followed by explicit commit. Long work returns
202 + Location below `/api/files/operations/{id}`; polling/cancellation uses that exact identity. Native
uncertainty never authorizes blind re-upload. Stable service IDs are independent from temporary workflow IDs.
Current full-path forms are intentionally retained: folder `{kind:"folder",path,parents?}`, move/copy string
`from`/`to`, and upload top-level `path`. Folder path excludes destination; upload path excludes destination
and target, and means destination in create mode or target in replace mode. New uploads canonically use
`destination:Destination` to create, or `target:EntrySelector` plus contentRevision condition to replace.
Admitted work binds identity and location; moved/recreated targets or ancestors fail `412 target_changed`.

Save links (for agents):

```text
https://your-host/s/abcd2345efgh2345
```

The URL itself is the token plus the instructions: `GET` only returns a prompt and accepts no content.
Generated save and Connect prompts call `/api/files` content or a transfer-class session/commit and
follow durable Operations. Settings → Connect can mint as many save links as needed, show recent use,
and revoke them at any time; a revoked
link stops working immediately. The short code has no eam_ prefix and also works directly as a Bearer token
for its existing file read/write access, without implicit change-history or subscription grants. Connect's
recent activity lists older recorded writes; connection/account/event activity remains in audit_log,
while the new owner file audit collection is separate.

Changes require explicit file read plus changes; subscriptions/SSE additionally require subscribe. Existing
tokens and save links receive neither implicitly. Owner sessions have both. Scope still follows native-aware
paths; an ID cannot bypass it. Policy edits/revoke advance a monotonic generation, so old cursors cannot revive
after grants are removed and restored. Names and identical policy saves do not advance it. GET /api/audit
requires an owner cookie and uses plain resources/Problems independently from account activity.

Token management:

```bash
eam token create --email you@example.com --name sync --changes --subscribe
eam token list   --email you@example.com
eam token revoke --email you@example.com --id <token ID>
```

The browser has the same thing at `/settings/connect`: clicking **Add app** mints a connection with the defaults and
shows a QR code plus a one-line prompt, while its path, permissions and lifetime stay editable in the same
panel. The prompt links to `/s/<token>`, which returns the full instructions from the live row. The page
mints apps only; tokens can still be created with the CLI or the web API and are listed there for revocation.
Everything is backed by `api_tokens`. An app starts nameless and names itself with `PATCH /me` after
scanning. File changes and Live file changes have separate explicit checkboxes, initially disabled; Read is
required for both and File changes is also required for Live file changes. QR JSON stays credential-only;
GET /me and the live instructions report current grants. The payload and the page design are in [docs/design/connect.md](docs/design/connect.md).

### The API the web UI uses

File requests use `/api/files` with plain resources and Problem Details. Cookie mutations require the
session CSRF token and configured Origin. The account/event APIs below retain their envelopes.
Legacy `/api/fs/*` routes and the old root file routes (`/capabilities`, `/list`, `/search`, `/mkdir`,
`/move`, `/copy`, `/delete`, `/upload`) return 410 and have no handlers behind them.

| Method | Path | Description |
|---|---|---|
| POST | `/api/auth/code` | Send a sign-in/sign-up verification code; in development without SES it returns `devCode` |
| POST | `/api/auth/verify` | Sign in with a code; creates a passwordless account when the email is unknown and registration is open |
| POST | `/api/auth/login` | Password sign-in (only for accounts that have a password) |
| POST | `/api/auth/password` | Set/change the password; requires the current password when one exists |
| DELETE | `/api/auth/password` | Remove the password (requires the current password) |
| POST | `/api/auth/logout` | End the current session |
| GET | `/api/auth/me` | Current user (including `hasPassword`); anonymous requests return `user: null` |
| GET | `/api/account` | Settings summary (current user, save links, recent activity, count of unclaimed legacy files) |
| GET | `/api/storage` | Providers this account may use, the one holding the files first, each with its run count and newest run; the backup feature's chosen provider (owner session only) |
| GET | `/api/storage/connections/{id}` | One provider's page: its newest run, the chosen backup provider, and that provider's own restore points |
| POST, PATCH, DELETE | `/api/storage/connections` · `/api/storage/connections/{id}` | Attach an account-owned provider, set the backup feature's folder on it, or remove it |
| POST, PUT, GET, DELETE | `/api/storage/connections/{id}/browser-probe[/{runId}[/object]]` | The speed test, run by the browser: start a run of 100 MB put and read back, send and receive the bytes, then delete the probe object. The server decides from the product whether those bytes go straight to the provider (signed URLs, no cookie) or through this service (the relay legs, cookie-authenticated), so the page always measures the path a real upload takes. Nothing is cached: the result describes the browser's network |
| PUT, POST | `/api/storage/backup-target` · `/api/storage/backup` | Choose the one backup destination, or start a snapshot/restore on a destination |
| POST | `/api/auth/email/current-code` | Send an email-change code to the **current address** (requires a session, used to confirm identity) |
| POST | `/api/auth/email/code` | Send an email-change code to the **new address** (requires a session) |
| POST | `/api/auth/email` | Change the email (requires codes for both the current and the new address) |
| GET | `/api/timeline?cursor=&limit=` | Read the event stream with authorized same-origin media references |
| DELETE | `/api/events/{id}` | Delete one event (a tombstone, so it cannot come back) |
| GET | `/api/timeline/status` | Organizing progress (unfinished tasks, files organized, earliest/latest month) |
| POST | `/api/timeline/rebuild` | Force a full re-organize of the current account (drops the analysis results, moves the change checkpoint to the feed head and backfills the whole tree) |
| GET | `/api/health` | Liveness probe |

The auth write endpoints validate `Origin`/`Host` and rate limit in in-process memory (code sends: 30 per hour per
IP, 5 per hour per email, with a 60-second cooldown per email; code verification: 30 per 15 minutes per IP;
password sign-in: 30 per 15 minutes per IP, 10 per 15 minutes per email).

## Environment variables

| Variable | Description |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `APP_SECRET` | Stable application secret independent of storage credentials |
| `STORAGE_PRODUCT` | `aws-s3`, `cos`, `minio`, `rustfs` or `local`; it selects the driver, the transfer class and the write guarantees |
| `STORAGE_BACKEND` | The driver behind the product (`local`, `cos` or `s3`); normally derived from `STORAGE_PRODUCT` |
| `FILE_COOKIE_ORIGINS` | Explicit allowed cookie mutation origins including port |
| `FILE_MAX_SINGLE_PUT_BYTES` | Simple PUT/object publication policy for interactive requests; default 32 MiB, object maximum 5 GiB. A snapshot or restore derives its staging bound from the entries it copies instead |
| `FILE_OBJECT_SPOOL_ROOT` | Durable per-connection spool where an object product stages parts before publishing |
| `COS_SECRET_ID` / `COS_SECRET_KEY` | Server-side COS control and class A URL signing; never give them to the frontend |
| `COS_BUCKET` / `COS_REGION` | The bucket must include the APPID |
| `APP_ENV` | Required: `development` or `production`, no default; decides Secure cookies and the behavior when SES is not configured. `make dev` supplies `development` |
| `SESSION_TTL_DAYS` | Session lifetime, 30 days by default |
| `TIMELINE_ENABLED` | Whether events get organized in the background (grouping photos into events), `true` by default; set it to `false` to keep only the read endpoints |
| `TIMELINE_WORKERS` | Background organizer concurrency, 2 by default |
| `TIMELINE_MONTH_BUDGET` | How many display units a month may occupy at most (1 unit ≈ 72px), 24 by default |
| `TIMELINE_TZ` | Which day an event's time is bucketed into, `Asia/Shanghai` by default |
| `COOKIE_SECURE` | Secure is added automatically in production; set it to false for local http debugging |
| `ALLOW_REGISTRATION` | Set to false to close registration; open by default |
| `ADDR` / `PORT` | Listen address; `:8080` by default (`ADDR` wins) |
| `WEB_DIR` | Frontend build output directory; when empty it finds the repo's `web/dist` |
| `USER_QUOTA_BYTES` | Storage limit per account in bytes; 0 or empty means unlimited |
| `SES_REGION` | Tencent Cloud SES region, `ap-guangzhou` by default |
| `SES_FROM_EMAIL_ADDRESS` | A sender address already verified in SES; may include a display name, as in `Everything About Me <noreply@yourdomain.com>` |
| `SES_TEMPLATE_ID` | Verification code template ID (default / English) |
| `SES_TEMPLATE_ID_ZH` | Optional Chinese template ID; falls back to `SES_TEMPLATE_ID` |
| `SES_TEMPLATE_VAR` | Template variable name, `code` by default |
| `SES_SUBJECT` | Subject of the default (English) verification email |
| `SES_SUBJECT_ZH` | Subject of the Chinese verification email |
| `SES_REPLY_TO_ADDRESS` | Optional reply-to address |
| `SES_SECRET_ID` / `SES_SECRET_KEY` | Independent server-side mail credentials |

## Ops commands

Every backend maintenance script lives in one binary (`make` is just a shortcut):

```bash
cd backend && go run ./cmd/eam --help          # or ./bin/eam --help
go run ./cmd/eam migrate                       # create / upgrade tables
go run ./cmd/eam doctor [--write] [--max-operation-age 30m]  # self-check; --write probes COS, --max-operation-age fails when the oldest nonterminal operation is older
go run ./cmd/eam reconcile --owner … [--inventory …] [--dry-run]
go run ./cmd/eam storage-resolve-upload --operation-id … [--dry-run]  # operator fallback: release a discarded upload whose abort answer was lost
go run ./cmd/eam storage-ledger-prune --owner-id UUID [--dry-run]  # reclaim expired settled intent records; non-terminal records stay
go run ./cmd/eam file-changes-prune --owner-id UUID [--dry-run]
go run ./cmd/eam file-audit-prune --owner-id UUID --before DATE [--dry-run]  # delete audit rows older than an explicit cutoff
go run ./cmd/eam file-operations-prune --owner-id UUID [--dry-run]  # delete terminal operations past retention; referenced or live ones stay
go run ./cmd/eam file-changes-reset --owner-id UUID --writers-quiesced [--dry-run]
go run ./cmd/eam storage-rebind --owner-id UUID --from BOUND --to CONFIGURED --writers-quiesced [--dry-run]  # accept a moved root after the bytes are copied; never touches storage
go run ./cmd/eam claim --email … [--dry-run] [--keep-source]
go run ./cmd/eam token create --email … --name … [--prefix …] [--write=false] [--changes] [--subscribe]
go run ./cmd/eam token list   --email …
go run ./cmd/eam token revoke --email … --id …
```

Change pruning removes only an expired contiguous feed prefix, retaining effect receipts and file bytes.
Operation pruning deletes only settled operations past their retention window, and refuses any row a guard, a
retained change fact, a credit claim or a live upload session still needs; a row whose promoted columns
disagree with its document is repaired and kept rather than deleted.
Intent-ledger pruning removes only records whose operation already settled and whose 24-hour retention has
passed; a non-terminal record is never removed, because its native effect may still land. Admission needs no
empty spool, so a lost-index rebuild does not depend on this command or on hand-deleting driver evidence.
No automatic scheduler is wired. File audit has no default cutoff either: `file-audit-prune` deletes only
rows observed strictly before an explicit `--before`, because the audit is the only durable record of denied
and completed reads and of a settled effect's actor. The recommended window is one year; see
[the retention rule](docs/design/file-changes.md#retention).
Migration 032 binds each stream to one durable root/configuration namespace on first use. A bucket, region,
prefix or generation change makes the server refuse to start and name both roots; it never adopts the
configured root, because that would leave the previous tree unreachable and unreported. After the bytes are
copied and writers are stopped, `eam storage-rebind --owner-id UUID --from BOUND --to CONFIGURED
--writers-quiesced` updates the budget binding and rotates the change-stream namespace without listing,
copying or deleting a bucket. The other accepted path is to discard the index (empty database, migrate,
`eam reconcile`). After a database restore on the same root, use file-changes-reset instead. Every A → B → A
move is a rebind, whose namespace rotation already makes the old epoch unusable. Both commands refuse remaining
mutation guards or nonterminal Operations; a namespace rotation sets retained floor=head, expires old
snapshots/subscriptions and clears markers without changing file IDs or native bytes. Dry-run rolls back. New clients must bootstrap again; even same-namespace restores need reset to
invalidate restored checkpoints. See the
[root lifecycle runbook](docs/design/file-changes.md#durable-root-binding-and-restorerebind-procedure).

`make` has matching targets:

| Target | What it does |
|---|---|
| `make install` | Install dependencies the first time (Go modules + frontend and docs npm) |
| `make dev` | Start the Go backend, Vite and the docs dev server (Vite proxies `/api` to 8080 and `/apps` to the docs on 4321) |
| `make build` | Build the frontend, merge the docs site into `web/dist`, compile `bin/eam` |
| `make migrate` / `make check` / `make check-write` | Map to `eam migrate` / `eam doctor` |
| `make test` | Go tests + frontend typecheck and behavior tests + the docs build (schema and quality gate) |

## Known tradeoffs

- **Without SES configured, production cannot do code sign-in/sign-up**: development falls back to codes in the log; configure SES and a template before going live. Accounts that already have a password can still sign in with it.
- **Changing the email requires two codes, for both the current and the new address**: a session alone cannot change it, and the old address receives no change notice (a notification email could be added later).
- **Passwords are optional**: once set you can sign in with one; an account without a password depends entirely on the email being reachable.
- **A forgotten password is not fatal**: sign in with an email code and reset it in settings; but losing the email itself leaves no recovery path (no backup email, no recovery codes).
- **Rate limiting is in-process memory**: with multiple instances each keeps its own count, so strict limiting needs Redis.
- **Directory movement depends on backend and destination**: eligible Local moves use native root rename; growing/deeper destinations and flat object trees retain finite work. Outside-tool moves followed by additive reconcile do not automatically preserve IDs or remove old index entries.
- **Change tracking observes the index**: external creation/update appears after explicit scan/import; external deletions are not automatically pruned. Snapshot bounds, fixed cursor expiry and explicit retention maintenance apply. Webhooks, automatic prune scheduling and verified publisher identity are deferred.
- **No instant upload (dedup)**: computing a full SHA256 over TBs means reading all the data once. If we ever do it, use `size + hash of the first and last 1MB`.
- **Legacy data must be claimed by hand**: `eam claim` is O(number of objects) server-side copying; run `--dry-run` first.
- **Deleting an account** only cascades database records; the objects under `drive/<userID>/` in COS must be cleaned up by prefix yourself.
- **The frontend is a pure SPA**: first paint waits for application JS; heavy preview dependencies load on demand. Storage SDKs and credentials stay server-side.
- **Automatic events are heuristic for now**: they only look at path/size/type/time in the index and never read EXIF/GPS or image content; analysis, grouping, scoring, and naming are all interfaces (`Analyzer` / `Grouper` / `Scorer` / `Narrator` in `internal/timeline`), so wiring in multimodal models or an LLM is a matter of swapping the implementation. The health CSV is a built-in `AmbientExtractor`.
- **The event structure is in [`docs/design/events.md`](docs/design/events.md)**: one event = a time + one card (`photo` / `note` / `metric` / `html`) + an optional detail link; third-party apps submit through `POST /events` with a token that has `can_events`.
- **Old databases need file times backfilled**: `nodes.source_modified_at` is new in this change, and legacy rows only get it after one `reconcile` run; until then the stream falls back to the index update time.
- **"Daily video" detection is heuristic**: videos in the same directory spanning ≥7 days with ≥7 videos get folded into one series card; when the guess is wrong, a manual override could come later, or a model could replace it.
- **The stream follows the change feed, not a 20-minute sweep**: a settled change fact schedules analysis within seconds, so an upload through `/api/files` appears in the timeline without a manual rebuild. A **subtree** move is one folder fact and does not re-analyze every descendant (their current path still resolves; path-derived facts can lag until that file changes again); a file move or rename is re-analyzed.
- **Events have no in-site editor yet**: right now the only sources are automatic (photo sessions) and third-party submissions; hand-written events, health-change cards, and merging are all still missing.
- **Upgrading to the event model takes one migration run**: `sql/013_events.sql` creates `events` / `event_media` and marks the existing monthly snapshots stale; the organizer then recomputes each month's pieces into events from the change feed (or from its startup backfill). `POST /api/timeline/rebuild` forces the same recompute. Before the migration the stream is empty.
