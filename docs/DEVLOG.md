# Development Log

This is my personal development log for GraphMind. I started planning the project in November 2025, with the goal of building a document ingestion system that can gradually grow into a knowledge graph workspace.

I am using this file to record what was actually built, what broke along the way, and what decisions changed as the project became more concrete. It is not a formal changelog.

## 2025-11 — Starting Point

The first idea was much bigger than the current codebase: upload documents, parse them, extract entities, build a knowledge graph, add search, and eventually support AI Q&A.

At this point the plan was useful, but too wide. I wrote down the full direction first, then split it into smaller phases so the project would not become a collection of unfinished features.

The phase order became:

1. Basic infrastructure.
2. Document upload.
3. Markdown parsing.
4. Graph construction.
5. Search and retrieval.
6. AI chat and visualization.

The main decision here was to make upload and parsing work first. Everything else depends on having clean input.

## 2025-12 — Backend Skeleton

I started the FastAPI backend and added the first project structure: app setup, settings, API routing, and document-related modules.

One of the first problems was configuration. Some files expected a global `settings` object, while the config module only exposed `get_settings()`. A few setting names also did not match the names used by the app.

I fixed this by making the settings module expose the values the app actually uses, instead of leaving different parts of the backend with different assumptions.

This was a small bug, but it mattered because import-time failures make the whole backend feel broken before any endpoint can even be tested.

## 2026-01 — File Upload Module

I focused on the first real workflow: upload a file, validate it, store it, and show it back to the user.

The early version of the upload module had a mismatch between the API route and the storage service. The route expected a metadata dictionary, but the storage function returned a tuple. That made the code awkward and easy to break.

I refactored storage so the rest of the app can work with clear file metadata:

- original filename
- stored filename
- content hash
- file size
- extension
- storage path
- upload time

I also added validation before writing files to disk:

- allowed extension checks
- empty file rejection
- max size checks
- MIME detection fallback
- PDF and DOCX signature checks
- basic unsafe text pattern scanning
- filename sanitization

This module is now the most complete part of the project. It is still local-file based, but the flow is usable.

## 2026-02 — Markdown Parser

After upload worked, I started the Markdown parser. The goal was not just to convert Markdown to HTML, but to extract structure for future graph building.

The parser now handles:

- document title
- heading hierarchy
- links and images
- fenced code blocks
- list blocks
- section structure
- text chunks
- word count and reading time
- detected code languages

I also added tests around the parser because small Markdown edge cases can quietly break later modules.

The important follow-up was connecting this parser to the upload flow. A parser sitting alone in `services/` does not really help the app. Now, when a Markdown file is uploaded, the backend parses it in background work and the frontend can show a summary.

The current viewer is still simple. It shows summary-level parse information, not the full section tree and chunks yet.

## 2026-03 — Frontend Upload Experience

I built the first frontend around the upload workflow.

The first mockup was a single large HTML block. It was useful for visual direction, but it made the actual app code feel too generated and hard to maintain.

I split the upload UI into smaller React pieces:

- `UploadPanel`
- `UploadDropzone`
- `DocumentOverview`
- `DocumentList`
- `DocumentRow`
- `UploadRow`

This made the code easier to read and gave each part a clearer job.

I also adjusted the UI several times because the first version was too large visually. The current direction is a darker, compact workspace style with smaller typography, file icons, progress states, and status badges like `Done` and `Indexing`.

Graph, search, and chat panels exist in the frontend, but they are still demo-facing. They show where the project is going, not completed backend features.

## 2026-03 — Cutting Back Future Modules

At one point the backend started to look more complete than it really was. There were references to Redis, Celery, ClamAV, WebSockets, auth, vector search, and graph services.

That looked impressive, but it created a problem: some imports pointed to services that were not actually implemented yet. The project felt bigger, but less trustworthy.

I changed those future-facing pieces into smaller boundaries:

- rate limiting is currently a lightweight shim
- virus scanning keeps an interface but does not require ClamAV yet
- WebSocket progress has a placeholder endpoint
- Celery-compatible task code exists, but the current upload flow uses lightweight background work
- graph/search/chat remain planned modules instead of pretending to be done

This made the codebase more honest. It is better to have clear placeholders than fake production systems.

## 2026-04 — Docker And Running The App

I added Docker support so the project can be started more easily.

The first Docker Compose idea included the future full stack: Postgres, Redis, ChromaDB, MinIO, ClamAV, API, frontend, and worker services.

That was too much for the current state. Most of those services are planned, but not required by the app today.

I simplified Compose to the two services that actually run now:

- backend API
- frontend app

The future services are still documented in the roadmap, but the default Compose setup should match the current project.

## 2026-04 — FastAPI Lifespan Cleanup

FastAPI warned that `@app.on_event()` is deprecated.

I replaced the older startup/shutdown event style with a lifespan handler. This is a small cleanup, but it keeps the backend closer to current FastAPI practice and avoids leaving warnings around for later.

## 2026-04 — Documentation Pass

Before preparing the project for GitHub, I reviewed the README and docs.

The main issue was overclaiming. Some earlier text described the long-term product as if every feature already existed. That made the project look less credible.

I rewrote the docs around three buckets:

- working now
- partially wired
- planned later

The README now focuses on the current foundation: upload, validation, storage, Markdown parsing summary, and the React interface. The bigger roadmap lives in `docs/ROADMAP.md`, and future improvements live in `IMPROVEMENTS.md`.

## 2026-04 — Adding Practical Comments

I added short comments/docstrings to the main backend and frontend files to make the implemented features easier to understand at a glance.

The goal was not to explain every line. I only wanted each file to say what part of the current product it owns.

Examples:

- upload route comments list the implemented document API features
- storage comments explain content-addressed local storage
- validator comments summarize current safety checks
- Markdown parser comments list the structures it extracts
- frontend upload components describe their role in the upload workflow

This should make the project easier to read without making the code feel over-commented.

## 2026-04 — Upload UI Polish

After testing the upload flow with real files, I found several small UI problems that made the app feel less stable than the backend actually was.

The first issue was duplicate rows. A successful upload briefly showed both the temporary upload row and the saved document row. I changed the flow so the temporary row is removed before the refreshed backend list is applied.

The second issue was unsupported files. Dropping a PNG used to create an error row in the document list and show raw request text like `status code 400`. That was technically true, but not useful. Unsupported files are now blocked at the dropzone, and the user sees a short supported-types message instead.

I also tightened a few details that became obvious only after clicking around:

- Markdown preview can be toggled from the eye button.
- The active preview row now gets a highlighted eye state.
- The preview panel title uses the filename, while the Markdown H1 stays inside the structure details.
- Time labels now move from `just now` to minute/hour/day labels.
- File icons are easier to scan: Markdown, DOCX, code, PDF, and text no longer all look the same.

## 2026-04 — Multi-format Parse Summaries

Markdown was the first format with a visible parse summary. After adding PDF, DOCX, code, JSON, CSV, and HTML parsers, I noticed the UI still behaved as if Markdown was the only parseable file.

I changed the parsed summary endpoint and viewer so every supported file can expose what was actually extracted. PDF summaries now focus on the dimensions that matter for document quality:

- base text
- tables
- figures/images
- reading order

The PDF parser now prefers `pdfplumber` over `PyPDF2` so it can extract text
page by page and turn simple tables into searchable table chunks. `PyPDF2`
stays as a fallback for environments where pdfplumber is unavailable.

For now, PDF reading order is basic. It works well enough for simple documents, but complex academic PDFs with multi-column layouts, scanned pages, and figures will need a more deliberate layout/OCR pass later.

## 2026-04 — Real Upload Edge Cases

Testing with real files exposed a few problems that did not show up with simple sample documents.

The first issue was JSON storage. Uploaded `.json` files are stored as `hash.json`, while their sidecar metadata is stored as `hash.json.json`. My list endpoint was scanning every `*.json` file and accidentally tried to read the uploaded document itself as metadata. That broke the document list with a missing `created_at` field. I fixed this by validating the sidecar metadata schema before including a file in the list.

The second issue was duplicate uploads. Content-addressed storage already used SHA-256 filenames, but the API still behaved as if uploading the same content again was normal. I changed this into an explicit duplicate flow: the backend detects repeated content by hash and returns a `409`, and the frontend shows a `Duplicate` state instead of adding another row.

The third issue was HTML validation. I originally blocked any HTML containing scripts or inline handlers. That is too strict for this project because HTML is uploaded as source material to parse, not as a page to execute. The validator now allows script tags in `.html` source files while still blocking dangerous URL schemes such as `javascript:` and `data:text/html`.

The last issue was DOCX structure. A resume template used a Word table for layout, so the parser reported `paragraphs: 3` and `tables: 1`, even though the visible document had many more text blocks and no real data table. I updated the DOCX parser to read visible XML paragraphs, treat layout tables as searchable text, and only count compact grid-like content as actual tables.

## 2026-04 — Entity Extraction MVP

I started Module 3 with a small entity extraction layer. The first draft had the right idea, but the file accidentally lived under `__pycache__`, and the test file was closer to a demo script than an automated test.

I moved the extractor into `app/services/entity_extractor.py` and made the first version deliberately modest:

- rule-based technical entities for languages, frameworks, libraries, and concepts
- optional spaCy support for general named entities
- Markdown-aware extraction from headings, links, and code blocks
- import extraction from Python and JS/TS code fences
- entity normalization and deduplication
- lightweight relation hints such as `USES`, `DEVELOPED_BY`, and co-mentions

The important design choice was to make spaCy optional. The project should still start and the tests should still run if the local machine does not have `en_core_web_sm` installed. spaCy can improve recall later, but it should not make the module fragile during early development.

After testing the graph view, I tightened the entity extractor again. Simply
creating more nodes made the graph noisier, not smarter. I added a small domain
vocabulary, confidence filtering, and a dependency-free optional LLM hook:

- curated aliases such as `js` -> `JavaScript` and `RAG` -> `Retrieval Augmented Generation`
- local domain terms for frameworks, languages, libraries, and AI/search concepts
- a minimum confidence threshold before entities can enter the graph
- optional spaCy NER for general named entities
- optional LLM enhancer interface, disabled by default

This keeps the default project runnable without API keys or model downloads,
while leaving a clean place to add stronger extraction later.

I refined this again after seeing sparse and noisy graph output. The extractor
now tries to load the local `en_core_web_sm` spaCy model by default, but it does
not download anything during backend startup. If the model is missing, the
backend falls back to the deterministic rule/domain extractor.

I also expanded the domain vocabulary around the actual project direction:
RAG, LLMs, chunking, embeddings, vector databases, semantic search, reranking,
ChromaDB, Redis, Docker, and graph databases. Overlapping phrases now prefer the
more specific term, so `vector embeddings` becomes one `Vector Embedding` node
instead of also creating a generic `Embedding` node. This made the graph less
cluttered without hiding meaningful concepts.

The next graph review exposed a more important issue: most visible edges were
still labeled `mentions`, which made the graph hard to read. I changed document
edges to use more meaningful relation names:

- documents `CONTAINS` concepts
- documents `USES` languages, frameworks, libraries, databases, and tools
- documents `DEFINES` functions and classes
- documents `REFERENCES` people, organizations, locations, and products

I also added noise filters for version/build strings, hash-like fragments,
timestamps, weekday/date fragments, tiny numeric labels, and article-led text
snippets. The goal is for the main graph to show knowledge-bearing entities,
while low-level parser artifacts stay out of the default visualization.

I then added two smaller improvements to make the extractor cheaper and the
graph less document-centered. spaCy models are now cached by model name, so the
backend does not reload `en_core_web_sm` every time an extractor is created.
Same-sentence entity pairs also get low-confidence type-pair relation hints,
such as `FastAPI -> WRITTEN_IN -> Python` or `React -> WRITTEN_IN -> JavaScript`.
These hints are deliberately weaker than explicit pattern matches, but they
help the graph show connections between entities instead of only document-to-
entity spokes.

After testing the graph visually, I adjusted the frontend to treat those weak
`RELATED_TO` edges differently. The main canvas now lays out and renders strong
edges first, while weak low-confidence edges stay hidden until a node is focused.
The caption also reports shown edges separately from hidden weak edges. This
keeps the default graph readable without throwing away the extra relation hints.

I made one more graph readability pass after seeing labels collide and generic
location/snippet entities creep back in. The main graph now hides location/date
nodes by default, filters possessive location fragments such as `New York City's`,
and drops generic one-word fragments like `jargon`, `Method`, and `Generate`.
Relation labels are no longer always-on; they appear when a node is focused so
the graph can stay quiet until the user asks for detail. I also added a simple
label collision check in the canvas renderer and made the graph controls smaller.

Finally, I added an optional relation-enhancer hook for a future GPT pass. This
lets the backend accept LLM-suggested relation triples later without making GPT
part of the current default pipeline.

The next cleanup focused on the remaining noise I could see in real uploads.
spaCy was still technically correct when it found places like Halifax or New
York City, but those nodes did not help a technical knowledge graph unless the
document was actually about geography. I added a small domain-relevance score:
technical/domain entities stay high priority, generic words are filtered, and
location entities from spaCy only survive when their surrounding context looks
geographic.

I also made the deduplication layer more explicit. Curated aliases still handle
the common cases (`js` -> `JavaScript`, `ML` -> `Machine Learning`, `LLM` ->
`Large Language Model`), and the extractor now has an optional semantic
similarity hook for future sentence-embedding merges. That keeps the current
project dependency-light, but gives a clean insertion point for merging near
duplicates before the graph builder inserts nodes.

On the frontend, I added stronger minimum node separation to the graph force
layout. Labels are still truncated at word boundaries, full names live in the
hover tooltip, and the canvas skips labels that would collide with already drawn
labels. The graph still needs a richer relation-extraction pass, but it is much
closer to a readable working view than the first dense cluster.

I also added the first multilingual boundary. The extractor now reads its spaCy
models from configuration: `SPACY_MODEL` for the primary model and
`SPACY_EXTRA_MODELS` for optional extras. The default is English plus Chinese,
but other installed spaCy models can be added without changing code. Missing
models are skipped, so upload, search, and graph rebuilds do not depend on a
specific local NLP install.

I also added a small Chinese technical glossary for terms already used by this
project, including `知识图谱`, `实体识别`, `语义搜索`, `向量数据库`, `文档上传`, and
`文档解析`. These normalize back to the same canonical graph nodes as the
English terms, so Chinese and English notes do not split the same idea into two
separate entities.

## 2026-04 — First Knowledge Graph Builder

I added Module 4 to turn extracted entities into a graph. The first version used a demo-style NetworkX wrapper, but it was not wired into the API router and it added a new dependency before the current project really needed it.

I simplified the first graph builder into an in-memory service with a clear shape:

- document nodes
- entity nodes
- `MENTIONS` edges from documents to entities
- relation edges from the entity extractor
- node search
- neighbor lookup
- graph statistics
- frontend-ready visualization export

The graph API now rebuilds from the current uploaded documents, which is not the final persistence model, but it is honest for this stage. It means the Graph panel can show real data from uploaded files without pretending that Neo4j/Postgres graph persistence is already finished.

I also replaced the old full-pipeline demo script with assertions. The test now checks the real path from Markdown parsing to entity extraction to graph construction.

## 2026-05 — Graph Export

I added a small export layer to the graph API so the graph is not trapped inside
the browser view. The same rebuilt graph can now be downloaded as:

- Cytoscape-style JSON for frontend graph tooling
- GEXF for Gephi
- CSV for quick spreadsheet inspection

This is still based on the current in-memory graph rebuild, not long-term graph
persistence. That feels right for now: export is useful for debugging and demos,
while keeping the storage model flexible until the graph layer matures.

## 2026-04 — Search Module MVP

I added the first version of Module 5 for search. The initial draft used ChromaDB and sentence-transformers directly at import time. That is the right long-term direction, but it made the current backend too fragile because a fresh checkout would fail before the API even started if those heavy dependencies were missing.

I changed the first search module into a lightweight local vector index:

- parsed chunks become searchable records
- text is embedded with deterministic hashed term vectors
- cosine similarity gives a basic semantic score
- keyword overlap boosts direct matches
- the `/api/v1/search` endpoint now searches the current uploaded documents
- a small context endpoint is available for the future chat/RAG module

This is not a production vector database yet. It is a stable MVP that proves the parser output can feed search, and it leaves room to swap in ChromaDB later behind the same service interface.

## 2026-05 — Search Excerpt Cleanup

After adding web scraping, I noticed one search result that only said:
`Source: https://docs.python.org/3/tutorial/index.html`. The URL is useful in
the saved Markdown, but it is not useful as a standalone search result. It made
the search page look like it had found content when it had really found page
metadata.

I fixed this at the vector-store boundary instead of deleting the line from the
saved file. Before a parsed chunk is indexed, source-only lines are removed. If
the chunk becomes empty, it is skipped. This keeps the saved Markdown honest
while preventing metadata-only cards from showing up in search.

I also tuned excerpt generation so result cards open closer to the matched query
terms and do not clip raw Markdown links in the middle.

## 2026-05 — Retrieval-Based Chat MVP

I added the first version of Module 6 and Module 7: a question-answering engine
and a `/api/v1/chat` endpoint. The first draft called an external LLM provider
directly during service initialization, which made the backend too fragile for
the current stage. A missing package or API key should not stop upload, parsing,
graph, or search from working.

I changed the chat module into a retrieval-first MVP:

- rebuild the vector index from current uploaded documents before answering
- rebuild the in-memory graph before collecting graph context
- keep short in-memory conversation history
- return source documents from retrieved chunks
- answer locally from retrieved context when no LLM key is configured
- leave a clean future path for GPT/OpenAI answer generation
- expose `/api/v1/chat` through the main API router

This is not full GPT/OpenAI RAG yet. It is a stable bridge between the search
module and the future AI layer. The chat panel can now talk to real backend
context instead of only showing demo replies, while still running on a fresh
checkout without paid API keys.

## 2026-05 — Upload Validation False Positives

After adding more realistic test files, I hit a confusing upload problem: a short Markdown file named `RAG System Design.md` kept failing with "The file contents do not match its extension." Restarting the backend did not help.

The issue was not the file itself. `libmagic` was detecting a tiny Markdown document beginning with `# RAG System Design` as `video/MP2T`. The validator trusted the detected MIME type too much, so a normal `.md` file was rejected before parsing.

I changed the rule for text-like files. For `.md`, `.txt`, `.py`, `.js`, `.ts`, `.json`, `.csv`, and `.html`, the validator now checks:

- the extension is allowed
- the content is readable text
- the text does not contain blocked unsafe patterns

Binary document formats still stay strict. PDF and DOCX uploads continue to require their expected file signatures, so this fix does not make disguised binary files pass as Markdown.

I also added regression tests for the exact false positive:

- Markdown detected as `text/x-shellscript`
- Markdown detected as `video/MP2T`
- binary bytes renamed to `.md`

## 2026-05 — Opening Uploaded Files Safely

I added an open-file action to the document list because it is useful to inspect the original upload, especially while debugging parser output.

That feature needed a small security boundary. Uploaded files are user-controlled content, so the backend should not blindly render everything inline in the browser. The current rule is:

- passive formats such as text, Markdown, JSON, PDF, and images can open inline
- active formats such as HTML and code are forced to download
- every open response includes `X-Content-Type-Options: nosniff`
- inline previews also get a sandbox-style content security policy
- paths are still resolved through stored metadata, not arbitrary filesystem input

This keeps the workflow convenient without turning uploaded source files into pages that can execute inside the app.

## 2026-05 — Auth And User Isolation Pass

I started the authentication module after the document/search/chat flows were
already usable. The first question was whether to lock every endpoint
immediately. Technically that would be cleaner, but the frontend does not have a
login screen yet, so forcing auth now would make the current app hard to test.

I chose a transition step instead:

- `/api/v1/auth/register`
- `/api/v1/auth/login`
- `/api/v1/auth/refresh`
- `/api/v1/auth/logout`
- `/api/v1/auth/me`

Access tokens are short-lived JWTs, and refresh tokens are opaque random tokens.
Redis is used for refresh-token storage when available, with an in-process
fallback for local development. User records are still in memory for now; the
real version should move them into PostgreSQL when the database module lands.

I also hit a dependency issue here. `passlib[bcrypt]` was installed, but the
local `passlib`/`bcrypt` combination failed while hashing passwords. Instead of
letting auth break the backend, I changed the password helper to prefer the
`bcrypt` package directly, then fall back to passlib, then to PBKDF2 for local
development. That keeps the project runnable while still using bcrypt when the
environment supports it.

The bigger change was user scoping. New file metadata now includes `user_id`,
and the document, graph, search, and chat flows all read through the current
user context. To avoid breaking the current frontend, missing tokens resolve to
a stable `local-dev` user while `AUTH_REQUIRED=false`. When the frontend login
UI is ready, I can flip `AUTH_REQUIRED=true` and the same endpoints become
properly protected.

Tests now cover the token lifecycle and the existing upload/search/chat paths:
register, login, refresh, logout, document upload, file storage, vector search,
and local QA.

## 2026-05 — Rate Limiting Boundary

After adding auth, I added the first real rate-limiting boundary. This is mainly
about protecting the expensive parts of the system before the app grows into
multi-user usage.

The risks are different by endpoint:

- uploads can fill disk and trigger parsing work
- chat will eventually call GPT/OpenAI and cost money
- search can be spammed with repeated large queries
- graph reads are cheaper, but still rebuild in-memory state right now
- video generation is planned to be much more expensive than everything else

I added a `slowapi` wrapper in `app/core/rate_limit.py` with named endpoint
limits instead of hardcoding strings in every route. The current limits are:

- upload: `10/minute;100/hour`
- chat: `30/minute;500/day`
- search: `60/minute`
- graph reads: `120/minute`
- future video generation: `5/hour`

The limiter is designed to use Redis so counters are shared across API
instances. I also kept a no-op fallback for local development. If `slowapi` is
not installed yet, or Redis is not reachable, the backend logs that rate
limiting is disabled instead of failing startup. That keeps the project usable
while still making the production path clear.

One implementation detail mattered: `slowapi` needs a `request` parameter in
decorated route functions. I added that to upload, search, chat, and graph
endpoints while keeping the existing direct endpoint tests working.

## 2026-05 — Database Foundation

I started the persistence work with a small database foundation instead of
moving the entire graph into a database at once. The graph schema is still
changing as entity extraction improves, so persisting every node and edge now
would create extra migration work before the model has settled.

The first database pass adds:

- `DATABASE_URL` configuration
- SQLAlchemy engine/session setup
- startup table creation
- `users` table
- `documents` table
- PostgreSQL service in Docker Compose
- SQLite as the lightweight local default

The current app still reads document metadata from sidecar JSON files, but new
users and uploaded document metadata are mirrored into the database when
SQLAlchemy is available. This gives the project a real persistence path without
forcing a risky rewrite of upload, search, graph, and chat in one step.

I kept the database module optional during local development. If SQLAlchemy is
not installed yet, the backend still starts and the existing workflows keep
using local files. Once dependencies are installed and PostgreSQL is running,
the same code begins creating tables and writing users/documents.

The next persistence steps should be parsed chunks, extracted entities, and
graph nodes/edges. Neo4j can still be useful later for heavier graph traversal,
but PostgreSQL is the right source of truth for the current app.

I then replaced the sidecar-first document metadata read path with a small
SQLAlchemy `DocumentRepository`. File bytes still live in local storage, but
document list/detail now prefer the `documents` table when the database is
available. If the table is empty or the database is disabled, the service falls
back to sidecar JSON so older local uploads do not disappear.

This is the first real step away from the old in-memory/document-sidecar model:

- uploads mirror metadata into the database
- list/detail can read from the database
- delete soft-deletes the database row after removing the local file
- tests cover repository save/list/get/update/delete behavior

## 2026-05 — Virus Scanning Boundary

I added the first real virus scanning boundary around uploads. The first version
of this module looked more complete than it actually was: `virus_scanner.py`
had a ClamAV client, but the upload flow was not calling it yet. That meant the
code existed, but uploaded bytes still went straight from validation into local
storage.

I fixed the upload order so the pipeline is now:

1. validate extension, size, MIME, and basic content safety
2. stream the bytes to ClamAV when virus scanning is enabled
3. write the file only after both checks pass

The important part is that the scanner runs before `save_file()`. I do not want
the project to write suspicious bytes to disk and only then decide whether they
are safe.

I also made the scanner behavior configurable. Local development should not
depend on a running ClamAV daemon, so `VIRUS_SCAN_ENABLED=false` by default.
Docker Compose enables it and points the API at the `clamav` service. In that
environment, `VIRUS_SCAN_FAIL_OPEN=false`, so scanner outages block uploads
instead of quietly allowing them.

That split feels like the right compromise for this stage:

- local venv: keep upload/parsing easy to test
- Docker/production path: scan before storage and fail closed

I added tests for the scanner response parser and the upload integration. The
tests verify clean responses, threat responses, scanner outages, and the fact
that a detected threat never reaches storage. I still need to do a manual EICAR
test with the real Docker ClamAV service, but the backend boundary is now wired
instead of just documented.

## 2026-05 — WebSocket Progress Stream

I replaced the old placeholder WebSocket endpoint with a real job progress
stream. The route is now mounted at `/ws/jobs/{job_id}` and watches Celery task
state through `AsyncResult`.

The first version of this module looked complete from the outside, but it had
two gaps: the router was not included in the FastAPI app, and the background
document task never called `update_state()`. That meant the browser would not
have received real processing stages even if it connected successfully.

The current version sends compact progress messages:

- `PENDING` while the job is waiting
- `PROGRESS` with `pct` and `step`
- `SUCCESS` with the final result
- `FAILURE` or `REVOKED` for terminal errors

For local development, the Celery fallback now supports the small part of the
bound-task API that this needs. It is still not a full queue, but tests can
exercise progress-aware tasks without requiring Redis and a worker process.

## 2026-05 — Error Handling Cleanup

As the backend grew past upload and parsing, the rough exception handling became
more noticeable. A few places were still catching broad `Exception`s and either
returning an empty result or hiding the reason behind a generic message. That
made debugging feel worse than the actual bugs.

I added a small application error layer with stable error codes, then started
using it at the user-facing boundaries:

- upload validation now returns `upload_validation_failed`
- duplicate uploads return `duplicate_file`
- parse failures return `parse_failed` with file details
- unsafe stored-file paths and missing stored files have separate codes
- storage write/delete failures now return `storage_operation_failed`
- metadata database failures now return `database_operation_failed`
- ClamAV failures distinguish `malware_detected` from `virus_scanner_unavailable`

I also changed graph and search rebuilds to log skipped files instead of
silently ignoring them. A single bad document still should not break the whole
graph or search panel, but now there is a trail in the logs when that happens.

The service layer still keeps low-level exceptions close to the modules that
raise them, but user-facing operations now cross the API boundary as stable
application errors instead of random Python or database exceptions.

## 2026-05 — QA Fallbacks Made Visible

The chat endpoint can run without an OpenAI key, which is useful while the rest
of the pipeline is still moving quickly. The problem was that every fallback
looked the same from the outside: the user saw a weaker local answer, and the
backend did not always say whether search, graph rebuild, or the optional LLM
step had failed.

I changed the QA engine so the local answer path reports a `fallback_reason`.
For example:

- `openai_not_configured` when no GPT provider is wired yet
- `openai_package_missing` if the key is present but the SDK is not installed
- `openai_request_failed` if the provider call fails
- `no_retrieval_context` when search cannot find usable document context

The chat API still returns a normal answer, but debugging is less guessy now.
Search and graph context failures also write warnings instead of disappearing.
This keeps the MVP usable while making the weak spots easier to improve later.

## 2026-05 — Parser Fallback Logs

I also went back through `document_parser.py` and cleaned up the quiet fallback
paths. Some parser failures are normal, like a DOCX file not having comments or
saved page-count metadata. Those now use debug logs. Cases that usually mean the
file or XML part is damaged use warnings.

The goal is not to make the parser noisy. It is to make parser behavior
traceable when a PDF heading hint disappears, a DOCX XML part cannot be read, or
CSV parsing falls back from pandas to the standard library.

## 2026-05 — Web Scraper MVP

I started the web ingestion module because only supporting local file upload
feels too narrow for the project. A lot of useful knowledge starts as a web
page, and later a browser extension would probably call into the same backend
path.

The current version is intentionally small and fits what the app can honestly do
right now:

- fetch a public page
- remove obvious page chrome like scripts, nav, headers, and footers
- keep the title and source URL
- turn the readable text into a Markdown document
- store it through the same upload service used by normal files

That last part is important. Scraped pages should not become a separate kind of
content that every later module has to special-case. By saving the page as a
normal document, search, graph, and chat can pick it up through the existing
rebuild paths.

I also added a first safety boundary around URL fetching. The scraper blocks
local/private network addresses, checks the final redirected URL too, caps the
response size, accepts only readable HTML/text responses, and has its own rate
limit. This is one of those features where a simple implementation can become
dangerous quickly, so I would rather keep the MVP small and boring than make it
look powerful but unsafe.

## 2026-05 — Processing Pipeline Integration

I added a small processing pipeline service to connect the modules that were
previously working mostly on their own. A stored document now has one backend
path for:

- parsing the file
- persisting parsed chunks and extracted entities
- extracting graph entities and relation hints
- updating the in-memory knowledge graph
- indexing chunks into the local search store
- reporting progress for background workers

The first version had the right shape but was too script-like: it printed status
messages, swallowed exceptions into `success: false`, and imported an API helper
at module import time. That created a circular import once the upload route also
started using the pipeline.

I tightened it into a real service. Upload background tasks now call the same
pipeline wrapper as the Celery task, errors are logged and raised as
`PipelineError`, and progress updates go through a callback instead of `print`.
The parser/cache helper is imported lazily so the current API structure keeps
working without a circular dependency.

This is still not a distributed production pipeline. It is the current local MVP
path that proves the pieces can work together before replacing the in-memory
graph/search layers with persistent infrastructure.

## 2026-05 — Scheduled Reindex Task

With the processing pipeline in place, I added the first scheduled maintenance
task. The goal is simple: if parser rules, entity extraction, or search indexing
change, the backend needs a clean way to refresh existing documents without
re-uploading them.

The current version adds:

- `reindex_document(filename)` for one stored file
- `reindex_all_documents()` for the current document set
- optional Celery beat wiring controlled by `CELERY_REINDEX_ENABLED`
- `CELERY_REINDEX_INTERVAL_SECONDS` for the schedule interval

The beat schedule is off by default. That keeps local development predictable,
but the task code is ready for a worker/beat setup. The all-documents task keeps
going if one document fails and returns the failures in the task result instead
of hiding them.

This does not implement relation-strength decay or incremental indexing yet. It
is the basic operational hook: run the same pipeline again over stored files and
refresh parsed artifacts, graph state, and search chunks.

## 2026-05 — Prometheus Metrics

I added the first observability pass so the backend has something better than
"check the terminal and hope." The app now exposes a Prometheus-compatible
`/metrics` endpoint and records the pieces I keep needing while testing:

- HTTP request count and latency by route
- upload attempts by result and extension
- upload size buckets
- processing pipeline runs and duration
- search request count and result counts
- chat request count and answer length

The route labels use FastAPI's route pattern instead of raw URLs. That matters
because filenames and hashes would otherwise create a new metric series for
every uploaded file.

This is not a full monitoring stack yet. There is no Prometheus server,
Grafana dashboard, or alerting. The useful part for now is that the API has a
stable metrics surface, so production monitoring can plug in without rewriting
the app later.

## 2026-05 — Sentry Error Tracking

After metrics, I added the first error-tracking hook. Local development stays
quiet by default, but production can set `SENTRY_ENABLED=true` and
`SENTRY_DSN=...` to report backend exceptions.

The current pass does three things:

- initializes Sentry with environment and release metadata
- includes `VERSION` and optional `GIT_SHA` in the release name, so production
  errors can point back to a specific build
- keeps personally identifying request data off by default
- reports controlled 5xx `AppError` failures with the API code, path, method,
  and details

Unhandled FastAPI errors are also covered once the SDK is initialized. Expected
4xx errors are not reported; bad uploads and duplicates are normal user flow,
not production incidents.

This is still intentionally small. There are no custom dashboards, issue
ownership rules, or alert policies yet.

## 2026-05 — Redis-backed Celery Worker and Beat

I moved the background-task story from "the code can pretend to be Celery" to a
real Docker path with Redis, a worker, and beat.

The current shape is:

- `redis` stores Celery broker messages and task results
- `celery-worker` runs the document processing queue
- `celery-beat` can trigger `reindex_all_documents()` on a schedule
- API upload keeps the local fallback, but returns `job_id` when Celery is on
- `/ws/jobs/{job_id}` can watch that task id for progress updates

Local development still defaults to `CELERY_ENABLED=false`. That keeps the
single-process workflow simple when I am only testing upload or parsing. Docker
turns Celery on so the production-like path is available without changing code.

This left one visible gap: the backend had the job id, but the upload UI was
still using the old local progress.

## 2026-05 — Upload Progress Uses Celery Jobs

I connected the upload hook to the Celery job id returned by the backend. The
frontend now keeps the simple local path for `CELERY_ENABLED=false`, but when
the backend returns `job_id`, it opens `/ws/jobs/{job_id}` and uses the worker's
progress messages for the upload row.

That means the row can now move through backend states like queued, parsing,
extracting entities, indexing chunks, and done instead of only showing browser
file-transfer progress. Once the job finishes, the document list refreshes from
the API.

This is still intentionally narrow. It does not add retry controls or a full job
history panel yet.

## 2026-05 — Upload Job Controls

I added the first small controls around background upload jobs. There is now an
HTTP job endpoint for checking a task state, plus a cancel endpoint that asks
Celery to revoke a queued or running task.

The upload row now keeps the original browser `File` object while it is active.
That lets the UI do two useful things without asking the user to pick the file
again:

- cancel a running worker job
- retry a failed or cancelled upload row

This still is not a full job center. There is no persisted job history yet, and
cancel depends on the worker seeing the revoke request. For the current upload
flow, though, the user is no longer stuck watching a long-running row with no
way out.

## 2026-05 — Upload Row Processing Mode

The cancel button only appears when the backend returns a real Celery `job_id`.
That is correct, but it was easy to misread in local development: small files
finished quickly and the missing cancel button looked like a bug.

I added a small processing-mode label to the upload row:

- `Local` means the upload is being handled in the normal single-process dev path
- `Worker job` means the row is tied to a Celery task and can be watched/cancelled

Completed local uploads now stay visible briefly before the row disappears. It
is a tiny UI detail, but it makes the system behavior easier to understand while
testing.

## 2026-05 — Job History and Cleanup

The upload flow now records Celery-backed jobs in the database. Celery is still
the thing doing the work, but `processing_jobs` keeps the app's view of that
work: document id, filename, status, step, progress, error, and timestamps.

That gives the backend a place to answer questions like:

- what happened to this job after the browser refreshed?
- did it finish, fail, or get cancelled?
- when did it last update?

The `/api/v1/jobs/` endpoint returns recent jobs, while `/api/v1/jobs/{job_id}`
still returns the live snapshot shape used by the WebSocket flow. Cancel now
marks the stored row as `REVOKED` too, so the database and the UI do not drift
apart.

I also added a Celery cleanup task for old terminal jobs. It is opt-in through
beat settings, with Docker enabling it for the production-like path. The goal is
to keep useful recent history without turning the jobs table into an audit log
forever.

The frontend now has a small Recent jobs panel in Documents. It shows the latest
worker-backed tasks with their current step, progress, error text, and a cancel
button when the task is still active. It is meant to answer the simple question
I kept running into during testing: "what is the worker doing right now?"

## 2026-06 — Persisting Graph Nodes and Edges

The graph is no longer only a canvas-time rebuild. After the pipeline extracts
entities and relation hints for a document, it now writes that document's graph
slice into `graph_nodes` and `graph_edges`.

I kept this first version relational instead of jumping straight to Neo4j. The
entity and relation rules are still changing, and SQLAlchemy tables are easier
to adjust while the model is moving. Each edge carries a `source_document_id`,
so deleting or reindexing one document can replace just that slice without
wiping the whole graph.

The Graph API now reads persisted graph rows first. If the database has no graph
yet, it still falls back to the old rebuild-from-documents path, which keeps old
local data usable after upgrading.

## 2026-06 — Making the Graph Readable

After graph persistence landed, the graph finally had real rows to draw, but the
first view was still hard to read. File nodes pulled the canvas into a star, and
weak relations like `RELATED_TO` and `ASSOCIATED_WITH` made the center look much
busier than it actually was.

I split the graph view into two modes:

- `Entities` hides source files and focuses on stronger entity/entity edges.
- `Sources` brings file nodes back, but keeps document edges quieter.

The right panel now does more of the reading work. Selecting a node shows its
strong relations, source files, and how many weak links are being kept out of
the canvas. That feels better than trying to draw every label directly on top of
the graph.

I also removed the old demo graph fallback. It was useful before the backend was
connected, but it became misleading once deletes and persisted graph rows were
working: deleting every document should show an empty graph, not a fake neural
network sample.

On the backend side, relation extraction now has a small project-specific
stack-relation pass. It can recognize common edges such as `React →
INTEGRATES_WITH → FastAPI`, `FastAPI → USES → PostgreSQL`, and `Celery → USES →
Redis` when both entities appear in the same sentence or paragraph. It is still
rule-based, but it gives the graph a few more useful strong edges without
pulling in an LLM yet.

## 2026-06 — Optional S3 / MinIO Storage

The storage layer now has a second backend. Local disk is still the default
because it is fast and simple for development, but Docker/production-style runs
can set `STORAGE_BACKEND=s3` and point the app at S3 or MinIO.

I kept a local cache on purpose. The parsers still expect a filesystem path, and
rewriting every parser around streams would be a much larger change. With the
new path, upload writes the content-addressed file locally, pushes the same
bytes to the bucket, and stores the object key in metadata. If a worker needs to
parse a file that is not present on its own disk, storage restores it from the
bucket before parsing.

Docker Compose includes MinIO behind the `storage` profile, so normal local
runs do not get slower. When I want to test the shared-storage path, I can start
it with:

```bash
STORAGE_BACKEND=s3 docker compose --profile storage up --build
```

## 2026-08 — MinIO End-to-End Check

I finally ran the storage profile against a real MinIO container instead of
only relying on the fake-client tests. Upload, Celery parsing, safe open,
local-cache restore, and remote delete all worked through the S3 backend.

The run also found two integration bugs. The ARM Mac could not start the
original ClamAV image, so Compose now uses the official Debian image. clamd
also returned a NUL-terminated `stream: OK` response that the scanner treated
as unexpected. SlowAPI had a separate issue: rate-limited routes did not expose
a FastAPI `Response`, so a successful upload became a 500 while adding rate
limit headers. Both paths now have regression coverage.

My local PostgreSQL already used port 5432, so the Compose database now uses
host port 5433 by default. Services inside Compose still connect to
`postgres:5432`.

This was a MinIO test, not an AWS deployment. MinIO received the same boto3
requests that AWS S3 would receive, so the S3-compatible path itself was real:
the app uploaded the object, the worker parsed it, `/open` restored a deleted
local cache copy, and `/delete` removed both the document record and the remote
object. The final cleanup left the document list and graph empty, and the full
backend suite passed with 141 tests.

What this does not prove yet is the AWS production setup. IAM roles, bucket
policies, TLS, lifecycle rules, object versioning, cloud networking, and backup
behavior still need their own deployment test.

## 2026-08 — Frontend Accounts

The backend had register, login, refresh, and logout routes, but the browser was
still sending every request as `local-dev`. I added a compact account control to
the existing top bar and a shared login/register dialog, keeping the document
workspace as the first screen.

The API client now attaches the access token to normal requests. If an access
token expires, one refresh request renews it and retries the original call. A
page reload restores the current account through `/auth/me`, while signing out
clears the browser session and returns the panels to the local workspace.

Registration now checks the password in both places. The form gives immediate
feedback, while the API enforces the real boundary: at least 8 characters, no
more than bcrypt's 72-byte input limit, and no common weak passwords.

Local development still leaves `AUTH_REQUIRED=false`. This keeps the project
easy to run without Redis or an account, while signed-in requests already use
the user-scoped document, graph, search, and chat paths.

I also closed the restart gap in local auth. Registration was already writing
users to SQLAlchemy, but login and `/auth/me` only checked the process memory.
They now restore accounts by email or user id, so restarting the API no longer
makes a persisted account disappear.

The browser no longer keeps the seven-day refresh token in `localStorage`.
Register and login set a path-scoped HttpOnly cookie; Axios sends it only to the
auth routes when it needs a new access token. Curl and Swagger clients can keep
using the JSON token body, so this did not require breaking the existing API.

I also tested the switch that turns the local workspace into a private one.
With `AUTH_REQUIRED=true`, documents, jobs, graph, search, chat, and scraper
routes now have regression coverage for anonymous `401` responses. The browser
opens the existing account dialog when one of those routes rejects a request,
and the job panel explains that sign-in is required instead of showing a vague
loading error.

GitHub login now uses the same local account and token flow rather than adding
a second kind of session. The backend starts an authorization-code flow with
state and PKCE, reads a verified GitHub email, and links GitHub's stable numeric
user ID through a separate `oauth_identities` table. The callback sends the
browser a one-time handoff code; the access token is never placed in the URL,
and the refresh token remains an HttpOnly cookie.

The GitHub button only appears when the backend has a Client ID and Client
Secret. This keeps a fresh local checkout usable without OAuth credentials and
avoids suggesting that a provider is available when it is not configured.

I ran the S3 storage path against the MinIO Compose profile instead of relying
only on mocked storage tests. A Markdown file made it through upload, parsing,
safe inline opening, and deletion; the object appeared under the user's prefix
and disappeared from the bucket after deletion.

That run also caught a startup race in `minio-init`. Compose could start the
initializer before MinIO accepted connections, leaving the bucket uncreated.
The initializer now retries the connection before creating the bucket. Local
S3 mode also needs `boto3` installed from `backend/requirements.txt`.

The account-isolation check found one more edge case: MinIO object keys were
user-scoped, but the local parser cache still used only the content hash. Two
users uploading the same bytes could therefore collide before the remote write.
Signed-in workspaces now get separate cache directories, while old `local-dev`
paths remain readable.

## 2026-08 — Relation Strength and Node Importance

Persisted graph edges are stored once per source document so one file can be
reindexed or deleted cleanly. The read path was returning those rows separately,
which meant the canvas could lose evidence when the same relation appeared in
more than one document. It now combines matching source, target, and relation
rows, adds their weights, and keeps the strongest confidence.

The visual graph now gives each node an importance score based on weighted
connectivity. More central nodes render larger, repeated relationships render
with thicker lines, and the selection panel shows both relation strength and
node importance. A repeated weak relation can become visible; a one-off weak
guess still stays out of the default entity view.

## 2026-09 — Security Review Follow-up

A review found three places where an identifier was being trusted too early:
job IDs, scraped redirect targets, and content-hash filenames used as database
IDs.

Job reads, cancellation, and WebSocket connections now check the current user
before touching Celery. The scraper validates every redirect, only allows the
standard web ports, and opens the socket to the IP address that was checked.

Document rows now get their own UUID. Parsed chunks and entities keep both the
document ID and user ID, and their database constraints point back to the
owning document. Existing SQLite and PostgreSQL databases are upgraded at
startup so old hash IDs and their graph, job, and parse references move
together.

## 2026-09 — PostgreSQL Migration Hardening

The first server-side migration assumed that every old `document_id` still
pointed to a document. That is not safe for a database that has been running
for a while: maintenance jobs used empty strings, failed jobs could keep
deleted IDs, and old tables could still have a `NOT NULL` job link.

I changed the PostgreSQL upgrade order so it now:

1. Allows `processing_jobs.document_id` to be null.
2. Clears empty and missing job references.
3. Removes orphaned parse artifacts and graph edges.
4. Adds each document foreign key as `NOT VALID`, then validates it after the
   cleanup has completed.

The migration also checks the delete action on an existing foreign key. If an
older constraint uses the wrong action, it is replaced so deleting a document
can really set its job history link to `NULL`.

I added an opt-in PostgreSQL regression test covering the old schema, orphaned
rows, repeatable startup migration, nullable job links, and `ON DELETE SET
NULL`. It runs when `GRAPHMIND_TEST_POSTGRES_URL` is set, so the normal local
test suite does not touch a developer's database.

## 2026-09 — SQLite Foreign-Key Enforcement

SQLite accepts foreign-key definitions but does not enforce them unless the
pragma is enabled on every connection. The database engine now registers a
SQLAlchemy connect listener for SQLite and turns `PRAGMA foreign_keys` on
before the connection is used.

The persistence tests now cover the behavior, not just the table metadata: an
orphaned parsed artifact is rejected, parsed rows and graph edges are removed
with their document, and a finished job keeps its history while its document
link becomes `NULL`.

## 2026-09 — Celery Job Creation Race

There was a small but real race in the upload path. The API used to publish the
Celery task and create the history row afterward. A fast worker could finish in
that gap, then the late `PENDING` write would make the job look stuck forever.

The API now creates the job ID and its `PENDING` row before calling
`apply_async(task_id=...)`. If publishing fails, the same row is marked
`FAILURE` so the upload does not leave behind an unexplained job. The repository
also ignores stale active updates after a terminal state has been recorded.

The tests cover the ordering, a worker that completes before `apply_async`
returns, broker failure, and the repository's terminal-state guard.

## 2026-09 — Stop Deleted Documents From Being Reprocessed

Another race showed up around document deletion. A worker could already be
inside the parser when the user deleted the source file. Soft deletion leaves
the parent row in the database, so the worker could later insert fresh chunks
and graph rows even though the document was gone from the library.

Deletion now writes the tombstone first, marks active jobs as `REVOKED`, and
asks Celery to stop them. The worker checks that job state between pipeline
stages. The parsed-artifact and graph repositories also require an active
document owned by the current user, then check that condition again before
committing. The second check matters for the short window between parsing and
the database write.

The progress socket reads terminal job history as well as Celery state. That
keeps a deleted job visibly cancelled even if Celery reports `SUCCESS` after
the revoke request arrived. Regression tests cover late artifact writes, late
graph writes, job cancellation, reindex cancellation, and the WebSocket view.

## 2026-09 — WebSocket Ticket Authentication

The browser originally put the full access token in the WebSocket query string.
That works with the browser WebSocket API, but request targets are commonly
recorded by Uvicorn and reverse proxies. A reusable token should not end up in
those logs.

The upload flow now asks the authenticated jobs endpoint for a short-lived
ticket before opening the socket. The ticket is random, expires after 60
seconds, is tied to one `job_id`, and is consumed atomically on the first
connection. The socket checks the job owner again after consuming it.

The ticket store uses Redis when available and a small in-memory fallback for
local development. The fallback keeps the normal no-Redis setup usable, while
production deployments can share tickets across API instances. The WebSocket
handler no longer accepts `access_token` from the query string.

I added coverage for ticket binding, one-time use, unknown jobs, and rejection
of the old access-token query parameter. The API reference now documents the
two-step handshake.

## 2026-09 — Redis Ticket Failure Boundary

The ticket fallback was useful when developing without Redis, but it was too
quiet about the limit of that approach. In a multi-process deployment, a ticket
kept in one API process cannot be consumed by another process.

The fallback is now controlled by `WEBSOCKET_TICKET_MEMORY_FALLBACK` and only
works when `ENVIRONMENT` is `development` or `test`. When Redis is unavailable
outside those environments, the HTTP ticket endpoint returns `503` with a short
retry hint. A WebSocket handshake closes with `1013` so the client knows this is
a temporary service problem rather than a bad ticket.

The test suite covers both the local fallback and the production failure path.

## 2026-09 — PostgreSQL Migration Test in CI

The PostgreSQL migration regression test used to be skipped unless a developer
set `GRAPHMIND_TEST_POSTGRES_URL` by hand. That left the most database-specific
part of the upgrade path outside the normal check run.

GitHub Actions now starts PostgreSQL 16, runs the migration test explicitly,
and then runs the full backend suite with the same connection available. Local
runs can still use the isolated SQLite fixture; the PostgreSQL test remains
opt-in so it does not connect to a developer's database by accident.

## 2026-09 — Scraper Address Boundary

The scraper already checked private, loopback, and link-local addresses, but
that list missed the shared `100.64.0.0/10` range used by CGNAT and overlay
networks. The check now allows only addresses that Python marks as globally
routable. That keeps the rule short and also covers special-use IPv4 and IPv6
ranges without maintaining a growing blocklist.

I added parameterized coverage for CGNAT, metadata/link-local addresses,
documentation ranges, IPv6 local ranges, and known public resolver addresses.

## 2026-09 — V2 Research Workspace Boundary

The next direction for GraphMind is medical literature research. A flat list of
documents is not enough for that workflow because one account may have several
research questions, and the same paper may belong to more than one project.

I added a workspace record with an account owner, research question, domain,
status, and timestamps. The existing document, parsed-artifact, graph, and job
records now carry the workspace ID as well. The document uniqueness rule is
scoped to account, workspace, and content hash, so one paper can be reused in
two projects without mixing their derived data.

The old document, search, graph, and chat routes still work without a project
ID. They use one stable default workspace per account, which keeps existing
local data usable while the V2 UI is being built. New workspace routes provide
create, list, and owner-checked detail operations.

The startup migration creates those default workspaces and backfills old rows.
The worker also reads the workspace from the job row before processing, so a
custom project does not fall back to the default project when a task starts.
Tests now cover workspace ownership, the same paper in two projects, graph
isolation, and the worker scope passed into the processing pipeline.

## 2026-09 — V2 PR2: Medical Document Classification and Paper Structure

The next useful step was not to generate medical advice. Before that, the app
needs to know what kind of document it received and where a later answer came
from.

I added a small medical analysis layer beside the general parser. It uses
readable rules to identify research papers, guidelines, lab reports, imaging
reports, and a few other medical document types. The classifier keeps an
`unknown` result when the evidence is weak and stores safe signal names rather
than copying sensitive text into metadata. It also records a basic language
guess for English, Chinese, and Japanese material.

For research papers, headings are normalized to a shared set of section types.
The parser keeps the original heading, section order, page range, character
range, language, and evidence role. Chunks carry the same section and page
metadata, so a Results passage is not mixed silently with Discussion or
References. Compound headings such as `Results and Discussion` keep both
meanings instead of being discarded.

The profile and section rows live in their own tables and use the existing
user, workspace, and document boundary. Re-running an analysis replaces the
old rows in one transaction. A worker that finishes after a document is deleted
cannot write a new medical profile back into the database.

The existing pipeline still owns the upload flow. Ordinary files continue
through the generic parser, while a classified research paper gets the
section-aware chunks before entity extraction, graph construction, and search.
If the medical step fails, the generic chunks are kept. The new analysis
endpoint exposes the stored classification, missing sections, warnings, and
source ranges.

This phase deliberately stops before OCR, study cards, sentence-level citation
records, multi-paper comparison, diagnosis, or treatment recommendations. Those
features need the source locations from this step first.

## 2026-09 — Keep Medical Analysis Inside Its Workspace

While checking the medical analysis route, I found that a missing database row
could still fall back to the file store. That was fine for the older local-file
paths, but it meant a document from another workspace could be parsed under the
workspace in the URL.

The analysis route now keeps the database lookup scoped to the current user and
workspace. When database persistence is on, a scoped miss returns `404` instead
of looking through storage. The old storage fallback remains available only for
cache-only development setups. A regression test covers two workspaces owned by
the same user, which is the case that exposed the bug.

## 2026-09 — Keep Parse Results in One Snapshot

While reprocessing a document, I found that the medical profile and paper
sections could be committed before the parsed chunks and entities. If the later
write failed, the database and the in-memory cache described different versions
of the same file.

The parser now stages the medical rows, chunks, and entities in one SQLAlchemy
transaction. The cache is updated only after that transaction commits, so a
failed reparse keeps the previous cached result instead of publishing a partial
one. A missing or already-deleted document is reported as `not_persisted` and
does not create derived rows; when persistence is disabled, the existing
`cache_only` fallback remains available for local development.

The regression tests inject a failure during the later derived-data write and
verify that the old profile, section, chunk, and entity rows all stay intact.
They also verify that a failed commit does not add a new cache entry.

## 2026-09 — Tighten Paper Boundaries and Classifier Signals

A few edge cases showed that paper structure could look correct at the section
level while still losing the evidence location underneath. Layout hints from a
PDF could split `Results and Discussion`, a DOCX without Heading styles could
be reduced to the parser's default `Introduction`, and every chunk in a
multi-page section could inherit the whole section range.

The parser now prefers the complete heading, keeps body-heading detection for
unstyled DOCX files, and calculates each chunk's own page range while retaining
the enclosing section range. The classifier also requires medical context or
a strong document-format signal before accepting broad categories such as
guideline or lab report. A weak word like `recommendation` or `units` now
leaves an ordinary document as `unknown`.

Regression tests cover all four cases so later parser changes do not quietly
bring the old behavior back.

## 2026-09 — Narrow Medical Classification Signals

The classifier still trusted a few ordinary words too much. `specimen`,
`impression`, and `frequency` can appear in software notes or everyday writing,
so seeing one of them alone is not enough to call a file medical. They now need
the surrounding wording that belongs to a lab report, imaging report, or
prescription.

I also found that a published clinical practice guideline could be scored as a
research paper just because it contained an abstract, methods, results, and
references. A clear guideline title now takes priority over that structure.
Titles such as `Evaluation of a Clinical Practice Guideline ...` keep the
research-paper path because they describe a study about a guideline, not the
guideline itself.

The classifier version is now `medical-rules-v2`. Tests cover the three ordinary
English false positives, a journal-published guideline, and a guideline
evaluation study.

## 2026-09 — Use Real Titles and Local Classification Context

The upload path can give the classifier a storage hash instead of the title a
reader sees. A guideline with a strong paper-like structure was therefore
sometimes treated as a research paper.

Classification now checks the PDF metadata title, parser title, original
filename, and a validated first body title before an Abstract heading. It no
longer treats every opening line as a title. Hash and UUID storage names are
ignored when deciding whether a title is an explicit guideline title. PDF
metadata titles are also passed through by both supported PDF parsers.

The classifier version is now `medical-rules-v4`. It no longer treats a lab or
prescription word as supported just because matching context appears somewhere
else in the document. `specimen` needs a nearby test and result signal, while
`frequency` needs medication and dose or administration wording in the same
short text segment. Single line breaks now end that segment. Japanese guideline
evaluation terms are handled separately from guideline titles. Tests cover the
real upload shape, cross-sentence false positives, and valid local context.

## 2026-09 — Keep Structured Medical Forms Together

The local context rule now keeps a short run of labeled fields together. This
covers common layouts such as `Specimen`, `Test`, `Result`, and `Reference
range`, as well as `Medication`, `Dose`, `Route`, and `Frequency`. The block is
limited to six lines and 300 characters, so an entire document is not treated
as one context window.

The classifier version is now `medical-rules-v5`. A lab result needs a measured
value or an explicit qualitative result, and a frequency signal needs a dose
or route value. A clear `Laboratory Report` or `Prescription` heading remains
enough to identify the document type. Body title fallback skips publication
metadata before `Abstract`, and Japanese guideline evaluation matching uses
specific evaluation phrases instead of bare `研究`.

## 2026-09 — Tighten Guideline Scope and Lab Values

The classifier version is now `medical-rules-v6`. Evaluation words only override
a guideline title when the title says that the guideline itself is being
evaluated, implemented, or audited. Phrases such as `Guideline for Assessment`
and `療效评价指南` remain guidelines.

Body title detection keeps an explicit guideline title even when it contains an
institution word such as `hospital`. Laboratory result fields now accept a
numeric value without a known unit and common scientific notation such as
`5.2 ×10^9/L` and `mIU/L`.

## 2026-09 — Distinguish Guideline Studies and Wrapped Titles

The classifier version is now `medical-rules-v7`. Guideline evaluation matching
now requires wording that makes the guideline the subject of a study, trial,
implementation, or outcome analysis. A guideline whose topic is assessment or
evaluation remains a guideline.

The PDF body-title fallback now joins up to three title-like lines before the
abstract heading. This keeps wrapped titles such as `Assessment and Treatment of
Rare Disease` followed by `A Clinical Practice Guideline` available for
classification.

## 2026-09 — Recognize Guideline Reviews and Comparisons

The classifier version is now `medical-rules-v8`. Guideline titles that describe
a systematic review, appraisal, comparison, concordance, or overview of
guidelines are treated as research papers. A guideline whose subject is
systematic assessment remains a guideline.

## Current State

As of September 2026, GraphMind has a working foundation:

- FastAPI backend
- React + TypeScript frontend
- document upload API
- drag-and-drop upload UI
- file validation
- local file storage
- optional S3/MinIO object storage with local parser cache
- document list/detail/delete
- duplicate detection by content hash
- Markdown parser
- Markdown parse summary endpoint
- frontend parse summary viewer
- basic parsers for TXT, PDF, DOCX, Python, JavaScript, TypeScript, JSON, CSV, and HTML
- pdfplumber-backed PDF text/page/table extraction with PyPDF2 fallback
- entity extraction MVP with rule-based technical entities and optional spaCy NER
- SQLAlchemy-backed graph node/edge persistence with in-memory fallback
- graph UI with entity/source modes and node detail panel
- vector search MVP over parsed document chunks
- retrieval-based chat endpoint with local fallback answers and visible fallback reasons
- web scraper MVP that stores public pages as searchable Markdown documents
- email/password and optional GitHub OAuth login with access/refresh token flow
- frontend login/register dialog with session restore and automatic token refresh
- workspace CRUD with a stable default workspace for compatibility routes
- user-scoped document, graph, search, and chat reads
- workspace-scoped documents, parsed artifacts, graph rows, and job history
- Redis-backed rate-limit wrapper with local no-op fallback
- SQLAlchemy persistence for users, document metadata, parsed artifacts, graph
  nodes/edges, and job history
- database-backed document metadata repository with sidecar fallback
- optional ClamAV virus scan before file storage
- WebSocket job progress stream for Celery-backed processing
- frontend upload rows can follow returned Celery `job_id` progress
- one-use, job-bound WebSocket tickets instead of access tokens in URLs
- frontend Recent jobs panel shows persisted worker job history
- Redis-backed Celery worker and beat services in Docker Compose
- Prometheus-compatible `/metrics` endpoint for API and pipeline counters
- optional Sentry error tracking for production 5xx failures
- stable API error codes for common upload, parse, and file access failures
- explainable medical document classification with an `unknown` fallback
- English, Chinese, and Japanese paper section normalization
- page-aware paper sections and section-aware chunks with source ranges
- `medical-analysis` endpoint with missing-section and parser-warning fields
- Docker Compose for API + frontend
- tests for the core backend pieces

The project is not yet a full knowledge graph system. The graph, search, and
chat screens can now use real extracted data, but relation quality, graph query
depth, and production auth are still early-stage. The V2 medical research
workflow now reaches document classification and paper structure parsing; study
cards, sentence-level citations, and the paper-focused frontend are not
implemented yet.

## Next Steps

The next realistic steps are:

1. Add study cards whose facts carry sentence-level citations and an explicit not-found state.
2. Add the workspace and paper workflow to the frontend.
3. Add multi-paper comparison only after single-paper evidence is traceable.
4. Improve graph quality with better relation extraction and edge weighting.
5. Test the account flow with `AUTH_REQUIRED=true` behind HTTPS and secure cookies.

## 2026-09 — V2 PR4: Evidence-Backed Medical Insights

The next step after classification and paper section parsing was a bounded
single-document explanation. The first version should make its sources clear
before it tries to behave like a general medical chatbot.

I added a versioned medical insight run with three persistence tables: the run
status, the validated report, and the source evidence rows. A run is scoped to
the user, workspace, document, and current file hash. Starting the same version
again reuses the existing queued, running, or successful run. A changed source
hash leaves the old report available as outdated until a new run succeeds.

The analysis path now selects page-aware chunks from the medical sections. Each
selected chunk receives an `EVIDENCE_###` ID before it is sent to the provider.
The report schema requires those IDs on the overview, findings, limitations,
plain-language interpretation, and boundary statements. The citation validator
rejects unknown IDs and references-only citations. It also checks that the
saved evidence belongs to the same document version.

The default provider is a deterministic local extractive provider. It gives the
feature a working path without requiring a GPT key or sending medical text over
the network. The provider interface and repair prompt leave room for a future
GPT/OpenAI adapter, but that adapter is not claimed as part of this change.

Before analysis, the context builder applies a token limit and basic PII
redaction for values such as email addresses, phone numbers, patient IDs, and
addresses. If the context is shortened, the run keeps a `context_truncated`
warning. Provider output is parsed with strict Pydantic models, gets one repair
attempt when its JSON or citations are invalid, and is discarded if validation
still fails. Logs keep error codes and field paths, not prompts, source text, or
raw provider output. A safety check adds the medical disclaimer and rejects
personal diagnosis or direct medication instructions.

The API is available under the existing `/api/v1` prefix. It supports starting,
polling, retrieving the latest successful run, and explicitly reanalyzing a
paper or guideline. The document list now exposes the medical kind so the UI
does not offer this action for an unknown or ordinary PDF. The document panel
shows the report and lets the user open each citation's page, section, chunk,
character range, and quote. It does not yet embed a PDF viewer or jump the
browser to a page.

The original upload and parsing records are unchanged when an insight fails.
Document deletion also removes the related insight rows. The backend suite is
now `266 passed, 1 skipped`; the remaining skip is the PostgreSQL migration
test when no test database URL is configured.

## Current V2 State

The V2 path now covers workspace-scoped document classification, multilingual
paper structure, and a traceable single-document insight report. Study cards,
an external GPT provider, multi-paper comparison, OCR, and medical advice remain
outside this phase.

## Next Steps

1. Add study cards with explicit `not_found` states and citations.
2. Add a separately configured GPT/OpenAI provider with a clear external-data setting.
3. Add workspace and paper-detail navigation to the frontend.
4. Add multi-paper evidence comparison only after single-paper citations remain stable.

## 2026-09 — V2 PR5: External Medical AI Provider and Claim Checks

The single-document report can now use an explicitly configured OpenAI
Responses API provider while keeping the deterministic extractive provider as
the local default. External calls use schema-constrained output, server-side
credentials, bounded retries, output limits, and `store=false`. Prompts and
document passages are not written to application logs.

Long papers now reserve context across distinct sections before using the
remaining budget for high-priority findings. Every report records selected and
omitted sections, chunk and token counts, and whether coverage was complete.
The report schema adds structured study methods with explicit `not_reported`
states, applicability, and source-backed future research questions.

Citation IDs are still checked against the exact source snapshot. A second
validator now rejects several high-risk interpretation errors: unsupported
numbers or units, association rewritten as causation, preclinical evidence
presented as human efficacy, non-significant results presented as proof of no
effect, and speculative wording presented as established fact. Invalid output
gets one repair attempt and is never saved as a successful report if the checks
still fail.

The frontend identifies local versus external analysis, model and source
version, context coverage, and omitted sections. It also tells users when
selected redacted excerpts were sent to the configured provider. Live model
verification remains an opt-in manual check with public Chinese and English
papers; CI uses simulated responses and never needs an API key.

The follow-up review tightened four boundaries before merge. Method attributes
marked `not_reported` now accept only the fixed missing-value text and no
citations. Claim checks understand negated causal and no-effect statements in
English and Chinese. Context selection can extend a section's reserved excerpt
with the remaining budget instead of discarding usable capacity. External
processing is disclosed before the request, requires an explicit API flag, and
stores the confirmation timestamp on the run.

The next review closed two remaining consent and language boundaries. Support
validation now evaluates clauses on both sides of English and Chinese contrast
words, so a correct statement such as "association does not prove causation"
does not excuse a later causal claim. External-processing consent now carries a
fingerprint of the provider, resolved model, excerpt scope, and redaction mode.
If the server configuration changes after the disclosure is shown, the stale
request is rejected and the frontend reloads the terms before asking again.

## 2026-09 - Secure Runtime Auth Configuration

The runtime auth configuration now fails closed. `AUTH_REQUIRED` defaults to
true and `SECRET_KEY` defaults to empty; only explicit development or test
environments may opt into the account-free local fallback and public placeholder
key. Startup validates the environment, auth mode, and secret length before
creating directories or running database migrations. The Celery app applies the
same check so a standalone worker cannot start with weaker settings than the
API. The full combined backend suite passes with `320 passed, 3 skipped`.

## 2026-09 - V2 PR7: PubMed Literature Search Foundation

The next V2 layer is a bounded way to find public medical literature without
pretending that a search result is already evidence for a user's document. A
new query builder extracts a small set of explainable disease, symptom, gene,
and treatment terms, removes direct identifiers, supports date and study-type
filters, and produces a fingerprint for the exact query shown to the user.

The API now has preview, confirmed start, polling, and latest-run endpoints.
The preview discloses that only the reviewed query terms go to PubMed; the
uploaded file, parsed chunks, and document text stay inside GraphMind. Starting
without confirmation or with a stale fingerprint is rejected before any
external request is made.

The PubMed provider uses the official ESearch and batch EFetch endpoints. It
normalizes PMID, DOI, PMCID, title, abstract, journal, dates, authors,
publication types, MeSH terms, language, and retraction/correction state. It
uses HTTPS, does not follow redirects, keeps credentials and query text out of
logs, applies bounded retries and response limits, and rejects malformed or
unsafe XML responses.

Search runs and ranked result links are persisted within the user/workspace/
document boundary. Fresh runs can be reused through a TTL, while queued and
running runs carry leases so a lost worker becomes retryable instead of waiting
forever. Public article metadata is cached separately from the document scope.
Document deletion removes its runs and result links, and the existing document
permission checks are used for preview, start, latest, and polling.

The first version intentionally does not perform AI claim matching, evidence
grading, multi-paper comparison, automatic disease hypotheses, or treatment
recommendations. The local suite covers query redaction, provider parsing and
failure paths, scoped persistence, cache/retry behavior, confirmation, and
workspace isolation. The latest local result is `341 passed, 3 skipped`; the
PostgreSQL migration and row-lock checks remain conditional on
`GRAPHMIND_TEST_POSTGRES_URL`.

## 2026-09 - V2 PR7 Review Hardening

The literature-search boundary now keeps unknown disease extraction privacy
bounded. Unrecognized Chinese disease text always fails closed. Only locally
recognized dictionary aliases are converted to normalized PubMed terms;
relation markers never permit raw unknown Chinese text to leave GraphMind.
English aliases use word boundaries, so the short gene symbol `GLA` cannot
match a word such as `glaucoma`.

Search workers use a monotonic attempt count and a random attempt token. The
token is checked on heartbeat, success, and failure writes, so a worker from an
expired lease cannot overwrite a later attempt. Repeated public PMID metadata
uses PostgreSQL/SQLite conflict upserts, allowing concurrent searches to share
one cache row without turning a unique-key race into a failed run.

The PubMed parser now follows the official `CommentsCorrectionsList` location
and `RefType` attribute, distinguishing retracted articles, retraction notices,
corrections, correction notices, and expressions of concern. It accepts the
official external DTD declaration only after rejecting internal subsets and
entities, and streams EFetch responses so the configured byte limit is enforced
while reading.

Each search creates and closes its own Redis client, so a short-lived
`asyncio.run()` event loop cannot be reused by a later worker task. Client
failures can be retried instead of permanently poisoning the process. Malformed
token-bucket responses fail closed instead of being treated as a near-zero
wait. The Redis-backed token bucket remains shared by API processes and Celery
workers; outside development and test, loss of Redis coordination fails the
search and startup rejects attempts to disable either the limiter or its Redis
requirement.
The DOI and journal storage limits now match the normalized metadata model, and
the newest sort uses the official `pub_date` value. The local backend suite is
now `373 passed, 3 skipped`; PostgreSQL migration and row-lock checks remain
conditional on `GRAPHMIND_TEST_POSTGRES_URL`.

## 2026-09 - V2 PR8: Local Disease Ontology

Disease names are now resolved by a versioned, read-only local ontology before
the literature provider can be called. The package carries a manifest,
checksum, source metadata, deterministic gzip JSONL records, MeSH-backed query
templates, and a small curated seed that includes common and rare disease
aliases. `MEDICAL_ONTOLOGY_DIR` can point to a reviewed replacement package;
production startup rejects a missing or corrupt package when literature search
is enabled.

The query builder no longer guesses disease phrases from free-form text.
Exact Chinese and English aliases become standard PubMed terms, while unknown
Chinese text fails closed and short or ambiguous aliases such as `ALS` return
safe candidates for explicit selection. Match IDs are stable for a given
ontology version, and display labels retain the user's original spelling.

The preview API exposes `resolution_status`, candidates, ontology version, and
selected concept IDs. A search cannot create a run or contact PubMed until all
ambiguous aliases are resolved and the user confirms the resulting fingerprint.
Search runs persist terminology provenance and detected concepts so workers
replay the same query contract after a restart. Existing symptom, gene, and
drug rules remain available as the legacy non-disease boundary.

`backend/scripts/build_disease_ontology.py` builds the package only from local
operator-supplied MeSH/Orphanet files, the checked-in curated seed, and curated
aliases. MeSH XML is restricted to Descriptor Records with a `C...` TreeNumber;
Orphadata XML reads the standard child `OrphaCode` element and its synonyms.
Each explicit input must produce at least one usable record. The builder sorts
records, uses fixed gzip parameters, writes per-input file names and SHA-256
digests alongside source URL/release/license metadata, and validates the result
before reporting success. The checked-in package can be rebuilt with:

```bash
PYTHONPATH=backend .venv/bin/python backend/scripts/build_disease_ontology.py \
  --curated-seed backend/data/curated_disease_concepts.jsonl \
  --zh-aliases backend/data/curated_zh_disease_aliases.yaml \
  --output backend/app/services/medical/terminology/resources \
  --ontology-version curated-seed-2026.09.2 \
  --mesh-release seed \
  --source-revision 114e6da9d4ab3dfdc86af8a084def14fef7d3432 \
  --generated-at 2026-09-12T00:00:00Z
```

The PR8 local suite covers package integrity, official MeSH ID golden pairs,
deterministic builds, real-shaped MeSH and Orphadata XML, exact matching,
privacy, ambiguity confirmation, API selection, migration, and worker
restoration. Curated source URLs are pinned to the source revision recorded in
the manifest; the builder requires a full 40-character commit SHA, rejects
curated inputs without it, and rejects aliases that reference unknown concepts.
Concept models and the runtime loader repeat the source-ID consistency check so
replacement packages cannot bypass the build-time validation. The backend
suite is now `412 passed, 3 skipped`; the remaining
skips are environment-dependent PostgreSQL checks when no test database URL is
configured.

## 2026-09 - V2 PR9: Local Literature Evidence Matching

PR9 connects a completed, evidence-backed medical insight to a completed
workspace-scoped PubMed search without making another external request. The
matching service extracts only findings with valid source evidence IDs, keeps a
bounded finding/article set, snapshots the finding text, and computes a
deterministic local score from controlled condition terms, title/abstract
overlap, PubMed rank, and other explainable features.

Each candidate includes a finding-specific or condition-only specificity label,
matched terms, feature explanations, a quote from the stored abstract with
character offsets, and a conservative study card. Study categories and trial
phases come only from normalized PubMed publication types; the matcher does not
infer efficacy, evidence quality, diagnosis, or treatment advice. Retracted
articles are excluded, while corrections and expressions of concern remain
visible through warnings. The response makes clear that relevance is not proof.

The new match-run and evidence-match tables carry user, workspace, and document
scope, source snapshots, matcher version, article metadata hashes, and cascade
cleanup. Repeated requests reuse an unchanged input fingerprint. Document
deletion removes match links and runs while retaining the shared public article
cache. The API exposes create, polling, and latest-run endpoints; no frontend
or remote model integration is included in this phase.

Tests cover finding extraction and evidence requirements, deterministic bounds,
controlled-term and Chinese-language behavior, abstract offsets, publication
type classification, retraction handling, idempotence, stale article warnings,
workspace scope, migration constraints, and deletion cleanup. The local backend
suite is now `439 passed, 3 skipped`; the PostgreSQL-specific checks remain
conditional when `GRAPHMIND_TEST_POSTGRES_URL` is not configured.

## 2026-09 - V2 PR11: Evidence-Backed Questions for Clinicians

The medical insight report now has a V3 `question_suggestions` field for a
small, source-backed list of questions that a general reader can discuss with a
qualified healthcare professional. Each suggestion has a fixed category, topic,
interpretation type, plain-language rationale, and up to five evidence IDs. The
list is deliberately optional: when the source does not support a useful
question, an empty list is valid. The previous V2
`questions_for_professional` field remains readable for old saved reports and
is left empty by new provider output.

External providers may select only a structured intent and a server-owned report
source (`source_kind` and `source_id`). The server generates the final question
and rationale from controlled Chinese, English, or Japanese templates and
resolves Evidence IDs from validated report objects. Provider-supplied question
text and arbitrary Evidence IDs are never displayed or trusted. Supported
sources include study methods, key findings, medical terms, limitations, and
future research items. `evidence_gap` is intentionally not advertised because
the absence of a report cannot be proved by attaching an unrelated evidence
passage.

Category/topic compatibility, source existence, source evidence, and section
compatibility are checked before persistence. Incompatible selections fail
validation instead of silently changing topic. Resolved evidence is capped at
five unique IDs, and multiple suggestions for the same normalized category/topic
are deduplicated while retaining the first valid source. Saved V3 reports go
through the same normalization and unbound suggestions are removed before being
returned. Invalid output receives the existing single repair attempt; a report
is not saved when validation still fails.

Questions participate in the same citation, support, and medical safety checks
as the rest of the report. The safety validator rejects personal diagnosis and
treatment decisions while allowing questions explicitly scoped to study
findings, evidence, populations, or applicability. The prompt and local
extractive provider follow the structured intent contract and keep the question
list conservative.

The frontend renders structured question cards with category and rationale,
opens the cited source passage, and copies only the human-readable question and
reason to the clipboard. Legacy reports fall back to their old string list only
when they are identified as V2 or unversioned legacy data. The API and saved
report paths apply the same compatibility normalization.

Verification for the current implementation: local backend `499 passed, 3
skipped`, focused medical question and insight regressions `98 passed, 2
skipped`, and frontend `24 passed`. Frontend lint and production build,
Python `compileall`, and `git diff --check` also pass. The PR has no database
migration; reports remain JSON-backed. External model quality and semantic
question-to-evidence evaluation remain follow-up work before enabling that
provider for general users.

## 2026-09 - V2 PR12: Medical Evaluation Baseline and Regression Gates

PR12 adds a versioned, filesystem-only medical evaluation package at
`backend/evals/medical/v1`. The initial dataset contains 33 synthetic bilingual
cases across four suites: terminology privacy, insight safety, literature
matching, and evidence-backed clinician questions. Cases declare their review
status, rationale, fixtures, expected behavior, and hard-gated fields. The
loader rejects unsupported schemas, duplicate IDs, path traversal, missing
fixtures, malformed cases, and personal identifiers before execution.

The evaluation adapters exercise the existing production boundaries directly:
local disease query construction and shared confirmation, a full
MedicalInsightAnalyzer run with a recording provider, deterministic
finding-to-literature matching, and server-owned question template binding.
The runner emits stable JSON and Markdown reports, separates hard regression
gates from non-blocking Precision@3, Recall@5, MRR, abstention, and binding
observations, and provides smoke/full CLI modes with explicit exit codes. The
recording providers never contact PubMed, OpenAI, or another remote service.

The baseline also exposed and fixed a study-card classification boundary where
the phrase `clinical study` could match the substring inside `preclinical
study`. Publication-type matching now respects token boundaries, keeping
preclinical evidence distinct from clinical studies.

Focused PR12 tests pass (`26 passed`) and the full offline evaluation passes
(`35/35` cases and `247/247` hard checks). GitHub Actions runs the evaluation
as a separate five-minute job, publishes the Markdown summary, and uploads the
JSON/Markdown reports as an artifact. This baseline is an engineering
regression guard, not a clinical validation set or a claim about external-model
quality; public-paper and provider evaluation remain separate follow-up work.

## 2026-09 - V2 PR13: Clinician Question List and Visit Preparation

PR13 turns evidence-backed question suggestions into a workspace-scoped user
workflow. A user can save a server-generated question from a validated medical
analysis, organize it as saved, asked, answered, or dismissed, assign a
priority, and keep a private note. Saving accepts only the analysis run and
suggestion identifiers; the server re-resolves the question, source object,
evidence IDs, document scope, and current parsed snapshot before persistence.

Clinician questions are refreshed idempotently by `(document, category, topic)`
and preserve user-owned status, priority, position, and notes when the same
topic is regenerated. Optimistic versions protect edits from overwriting a
newer change. Questions whose analysis or parsed source is outdated,
unavailable, unvalidated, or deleted are excluded from new visit briefs and
are shown with an explicit source status.

Visit briefs are immutable, workspace-scoped snapshots containing one to ten
current questions. They copy the question text, rationale, evidence passages,
page/section locations, and optionally the user's private notes at creation
time. Later question edits or document re-analysis do not change an existing
brief. The API applies user and workspace checks to every read and write, and
document deletion removes questions, briefs, items, and their dependent
records.

The frontend adds a Visit Preparation page with a research-project selector,
question status groups, priority and private-note controls, source evidence,
selection limits, and a printable/PDF-friendly brief preview. The medical
insight panel can save a question using only the server-controlled suggestion
identity, while cached saved state is scoped to the current document.

The offline evaluation baseline now includes a `visit_preparation` suite with
synthetic bilingual cases covering server binding, refresh preservation,
stale and unvalidated sources, selection limits, dismissed questions, and
immutable snapshots. These cases are engineering regression checks, not
clinically expert-validated quality judgments; expert review remains a future
dataset task.

Follow-up hardening keeps each brief item self-describing by snapshotting the
document title, document date, and parsed source hash. Printable briefs render
evidence as always-visible articles and label each page/section with its source
document. Question positions are allocated per workspace and status group, and
reordering now uses one version-checked transaction that locks the group in a
stable order. The frontend disables card edits while a mutation is pending and
writes successful versions into the query cache immediately, preventing normal
status and note edits from reusing an old optimistic-lock version. Source
status also becomes unavailable when any live evidence row is missing, and
dismissed-question brief errors are reported as validation errors.

Document deletion now records a durable cleanup tombstone before removing
derived data. The document row tracks pending, running, failed, and completed
cleanup states, bounded attempts, a retry lease, and a stable last-error code.
Cleanup workers claim due tombstones before running the idempotent full cleanup
chain; a periodic Celery compensation task can republish rows when a broker or
worker is temporarily unavailable. Production startup rejects disabled Celery
cleanup and in-memory brokers, while local development keeps the synchronous
path and leaves failed cleanup visible as a durable pending record.

Migration tests cover existing deleted rows, repository tests cover lease and
backoff behavior, and task/service tests cover broker publish failure and
worker retry. The local backend suite is now `561 passed, 5 skipped`; the
PostgreSQL-specific checks remain conditional when no test database URL is
configured.

## 2026-09 - V2 PR14: Disease Research Profiles and Multi-document Aggregation

PR14 adds a workspace-scoped disease research profile read model. Users can
link a classified medical document to a locally selected MeSH or Orphanet
concept, review unassigned classified documents, and remove a link without
changing the source document or its medical analysis. The link stores the
concept names, matched alias, ontology version, source type, and optional
confirmed search-run reference. For this MVP each document has one primary
disease link, enforced by a unique `(user_id, workspace_id, document_id)` key;
content-level multi-disease ownership is deferred until findings and matches
can carry their own concept IDs.

Profile reads batch-load linked documents, current validated analyses, evidence,
literature matches, and non-dismissed clinician questions before passing them
to a deterministic aggregator. The aggregator keeps findings from different
documents separate, groups only by the explicit concept ID, preserves document
and analysis snapshots, deduplicates external articles by `(source,
external_id)`, and keeps withdrawn or corrected article warnings visible. It
does not call AI or external services, merge semantic findings, assign an
overall confidence score, rank treatments, or expose private Visit Prep notes.
Outdated, unavailable, malformed, and deleted sources are excluded or marked
with safe warnings rather than breaking the whole profile.

The backend exposes scoped link, profile, section-pagination, local concept
search, and unassigned-document APIs. The frontend adds a Disease Profiles
workspace page with local concept selection, linked-source management,
source-aware sections, a public-article drawer, retraction warnings, and a
Visit Prep entry point. Workspace and user checks are applied before all
profile reads and writes; disease-name search remains local-only.

Document cleanup now removes disease links as part of the existing idempotent
deleted-document cleanup chain. Migration coverage includes the new table,
foreign keys, primary-link constraint, workspace backfill, legacy duplicate
collapse, and orphan cleanup. The
offline evaluation package is `medical-eval-v1.3.0` with 50 synthetic cases,
including 8 disease-profile cases and 365 hard checks. The local backend suite
is `569 passed, 5 skipped`; the frontend suite is `39 passed`, with lint and
production build passing. These cases are engineering regression checks, not
clinically expert-validated quality judgments; expert review should be added
incrementally.

## 2026-09 - V2 PR15: Bounded Disease Profile Reads

PR15 bounds disease profile work before aggregation. The profile list now uses
scope-checked concept keyset pagination and loads derived inputs only for the
current page. The repository keeps the user and workspace predicates on every
derived-record query and avoids an unbounded fallback when no concept range is
provided.

Profile section reads use a server-owned input map. Findings, methods,
limitations, applicability, future research, and medical terms load validated
analysis evidence; external studies load only current analysis metadata and
literature matches; clinician questions load current analysis evidence and saved
questions without loading literature matches. A shared current-analysis check
continues to exclude stale, unvalidated, deleted, or parser-version-mismatched
sources.

The aggregator now exposes summary, detail, and section entry points. Summary
aggregation retains counts and warnings without retaining item payloads, while
section aggregation does not construct unrelated sections. Item offsets are
capped at 10,000, and the frontend can load additional profile pages through
the existing opaque cursor response without changing the API shape.

Regression coverage includes concept pagination without duplicates, scoped
batch loading, section input selection, summary/detail output compatibility,
bounded item cursors, and frontend profile-page loading. The performance work
does not add AI calls, external searches, new medical conclusions, caching, or
multi-disease content ownership.

## 2026-09 - V2 PR16: Disease Profile Source Pagination

PR16 bounds the source-document surface inside a disease profile. Profile detail
responses now include the first 20 linked documents and an opaque document-ID
cursor; later pages are fetched with scope-checked keyset queries. Unassigned
classified documents use the same bounded pagination with a total count, and
the frontend keeps loaded pages while offering retry and load-more states.

External article cards retain only a bounded preview of linked document IDs and
titles, while reporting the unique related-document count and whether the
preview was truncated. A scoped source-document endpoint resolves the full
related-document list only when the article is tied to the selected disease,
workspace, and a current validated analysis.

Section item responses now expose a `truncated` flag when the existing 10,000
offset safety boundary is reached, so the UI does not imply that all items were
loaded. Cursor pages use stable document IDs, deduplicate frontend additions,
and reset when the selected profile or section changes. The implementation does
not claim to make large section aggregation database-paginated; that remains a
separate performance task.

Regression coverage includes 101 linked and unassigned documents, 101 related
documents for an external article, scope and current-analysis checks, terminal
cursor behavior, section truncation, source retry/load-more UI, and existing
workspace and medical-evaluation gates. The local backend suite is `587 passed,
5 skipped`; the frontend suite is `44 passed`, with lint and production build
passing. These checks are engineering regression tests, not clinically expert-
validated quality judgments.

Follow-up hardening keeps internal document fields such as file hashes and
modification timestamps out of the strict public document model. External
source pages now require a non-empty parsed-source hash and a JSON object report,
scan past invalid candidates before filling a page, and return an empty page for
an existing source after its final cursor instead of misreporting a 404. The
repository and API regressions cover strict response validation, malformed or
empty reports, terminal cursors, and valid documents following invalid ones.

## 2026-12 - Fabry Guide Print Prototype

The clinician question card print prototype was tested in Chrome. The preview
contained only the card and reopened successfully after cancellation.

We deferred releasing Print because Copy covers the current one-question
workflow. Revisit printing when the guide offers a visit sheet with several
questions, or if readers regularly ask for paper copies.
