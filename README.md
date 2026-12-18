# MemoMind / Marketplace backend

MemoMind is a TypeScript backend for a personal knowledge workspace. Users can securely store notes, tasks, reminders, and conversations, then use AI to extract structured information, answer questions from their saved notes, and propose approved changes to their data.

It is a pnpm monorepo built around Express, PostgreSQL/Prisma, Redis/BullMQ, Azure OpenAI, pgvector, and LangGraph.

## What the system does

- Provides cookie-session authentication, CSRF protection, rate limiting, structured logging, Prometheus metrics, and health endpoints.
- Manages user-scoped notes, tasks, reminders, and conversations with pagination, soft deletion, and optimistic concurrency where applicable.
- Extracts notes, tasks, and reminders from natural-language capture messages with schema-constrained LLM output.
- Indexes active notes asynchronously for Retrieval-Augmented Generation (RAG).
- Answers questions with hybrid semantic and keyword retrieval, generated answers, and validated citations.
- Runs an intent-routed assistant with read-only search tools and approval-gated write tools.

## Architecture

```mermaid
flowchart LR
  Client[Browser or client] --> API[Express API]
  API --> PG[(PostgreSQL + pgvector)]
  API --> Redis[(Redis)]
  API --> Azure[Azure OpenAI]
  API --> Outbox[Outbox event]
  Outbox --> Worker[Worker / BullMQ]
  Worker --> Azure
  Worker --> PG
  Redis --> Worker
  Prometheus[Prometheus] --> API
```

The API owns synchronous user operations and assistant requests. Note writes create an outbox event; the worker reliably publishes it to the `rag-ingestion` BullMQ queue and indexes the requested note version in the background. The vector and keyword indexes remain isolated by `userId` throughout retrieval.

## Repository layout

```text
.
├── apps/
│   ├── api/                         # Express 5 HTTP application
│   │   └── src/
│   │       ├── modules/             # auth, notes, tasks, reminders, conversations, assistant
│   │       ├── middleware/          # session, CSRF, validation, errors, rate limits
│   │       ├── config/              # env, Prisma, Redis, LangGraph checkpointing
│   │       └── infrastructure/      # Prometheus metrics
│   └── worker/                      # BullMQ consumer and outbox dispatcher
├── packages/
│   ├── ai/                          # provider abstraction, extraction, RAG, tools, graphs
│   ├── database/                    # Prisma schema, client and repository implementations
│   └── queue/                       # Redis and RAG job contracts/queue
├── monitoring/prometheus/           # Prometheus configuration
├── docker-compose.monitoring.yml
└── pnpm-workspace.yaml
```

### Package responsibilities

| Package | Responsibility |
| --- | --- |
| `@app/api` | HTTP boundary, auth/security middleware, feature services, dependency composition |
| `@marketplace/ai` | Azure provider adapter, schema-constrained generation, embeddings, retrieval, LangGraph, tools |
| `@marketplace/database` | Prisma schema/migrations and data repositories |
| `@marketplace/queue` | Redis configuration, BullMQ queue, validated ingestion-job payloads |
| `@marketplace/worker` | Outbox publishing, job execution, retry and graceful worker shutdown |

The API modules use a consistent route → controller → service → repository shape. Zod validates request data before controllers, and repositories enforce user ownership in database queries.

## Local setup

Requirements: Node.js 20+, pnpm, PostgreSQL with the `vector` extension, Redis, and an Azure OpenAI resource with a chat and embedding deployment.

```bash
cd marketplace
pnpm install
Copy-Item apps/api/.env.example .env
pnpm --filter @marketplace/database db:generate
pnpm --filter @marketplace/database db:migrate
pnpm --filter @marketplace/ai build
pnpm dev
```

Run the worker separately:

```bash
pnpm worker
```

Useful checks:

```bash
pnpm typecheck
pnpm --filter @marketplace/ai typecheck
pnpm --filter @marketplace/ai build
```

The API reads `.env` from the workspace root. Use `apps/api/.env.example` as the complete variable reference. In addition to database, Redis, cookie, CORS, logging, and rate-limit settings, AI requires `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_CHAT_DEPLOYMENT`, `AZURE_OPENAI_EMBEDDING_DEPLOYMENT`, and `AZURE_OPENAI_API_VERSION`.

Never commit real credentials. Use production-safe cookie settings (`COOKIE_SECURE=true`) and a long random `AUTH_TOKEN_PEPPER` outside local development.

## HTTP API

All feature routes are under `/v1`. Successful responses vary slightly by module, but errors use this stable shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "requestId": "...",
    "details": [{ "field": "title", "message": "..." }]
  }
}
```

Every response can be correlated through `X-Request-Id`. Health and metrics are deliberately outside `/v1`:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/healthz` | Process liveness |
| `GET` | `/readyz` | Readiness; returns 503 while shutdown is in progress |
| `GET` | `/metrics` | Prometheus metrics |
| `GET` | `/v1/ping` | Basic versioned-route check |

### Authentication and request protection

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `POST` | `/v1/auth/register` | No | Create a pending user account |
| `POST` | `/v1/auth/login` | No | Issue session and rotating refresh cookies for an active user |
| `POST` | `/v1/auth/refresh` | CSRF | Rotate the refresh token and session cookie |
| `POST` | `/v1/auth/logout` | Session + CSRF | Revoke the token family and clear cookies |
| `GET` | `/v1/auth/session` | Session | Return the current authenticated user ID |

`POST`, `PATCH`, and `DELETE` endpoints that mutate authenticated data require the session cookie and an `x-csrf-token` header matching the readable CSRF cookie. Login and registration have dedicated rate limiters. Sessions are opaque tokens whose hashes are stored; refresh-token reuse revokes the token family.

### Notes, tasks, reminders, and conversations

All routes below require an authenticated session. Mutations also require CSRF.

| Resource | Endpoints | Notes |
| --- | --- | --- |
| Notes | `POST /v1/note`, `GET /v1/note`, `GET/PATCH/DELETE /v1/note/:noteId` | Text or Markdown notes; list supports `page`, `limit`, `search`, `category`, and `status`. Deletion is soft. Content changes trigger RAG indexing. |
| Tasks | `POST /v1/task`, `GET /v1/task`, `GET/PATCH/DELETE /v1/task/:taskId` | Supports status, priority, due date, and optional owned-note association. Lists support status, priority, note, and search filters. |
| Reminders | `POST /v1/reminder`, `GET /v1/reminder`, `GET/PATCH/DELETE /v1/reminder/:reminderId`, `POST /v1/reminder/:reminderId/pause`, `POST /v1/reminder/:reminderId/resume` | One-time reminders require `scheduledAt`; recurring reminders require an RRULE; all use a validated IANA timezone. |
| Conversations | `POST /v1/conversation`, `GET /v1/conversation`, `GET/PATCH/DELETE /v1/conversation/:conversationId`, `GET /v1/conversation/:conversationId/messages` | Stores assistant/user message history and a stable LangGraph thread UUID. |

Notes, tasks, and reminders use a `version` field for optimistic concurrency. Updates that require it must send `expectedVersion`; a concurrent update is reported as a conflict instead of silently overwriting data.

### Assistant endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/v1/assistant/capture` | Extract a non-persistent preview of notes, tasks, and reminders from text |
| `POST` | `/v1/assistant/ask` | Direct RAG question answering over the caller’s indexed notes |
| `POST` | `/v1/assistant/message` | Persist a conversation message and run intent classification, RAG, extraction, or agent tools |
| `POST` | `/v1/assistant/tool-executions/:toolExecutionId/approve` | Execute an approved pending write tool |
| `POST` | `/v1/assistant/tool-executions/:toolExecutionId/reject` | Reject a pending write tool |

`/message` requires an `Idempotency-Key` header. The API stores a SHA-256 hash of the normalized request per user/key, returns the original completed response for a duplicate identical request, and rejects a reused key with a different payload. This prevents repeated agent runs and duplicate write proposals caused by client retries.

Example direct RAG request:

```http
POST /v1/assistant/ask
Cookie: session=...
x-csrf-token: ...
Content-Type: application/json

{ "question": "What did I write about the project deadline?", "limit": 5 }
```

The response contains the answer, `insufficientContext`, metadata with model/retrieved-chunk count, and citations. Each citation resolves to a source number, note, chunk, title, and excerpt.

## Generative AI

`packages/ai` exposes an `AIProvider` interface so application code does not depend on Azure SDK message types. `AzureOpenAIProvider` implements:

- normal chat completion;
- chat completion with function tools;
- structured generation using an OpenAI/Zod response format; and
- single or batched embeddings.

The current configuration expects 1,536-dimensional embeddings, matching `text-embedding-3-small` and the `vector(1536)` database column. Inputs are checked for type, emptiness, size, vector dimensionality, and finite numeric values before they enter downstream persistence/search.

### Capture extraction

`POST /v1/assistant/capture` uses a low-temperature structured-generation prompt and a Zod schema. Given text plus an IANA timezone, it returns:

- `notes`: title, content, optional category;
- `tasks`: title, optional description, priority, optional ISO-8601 due time;
- `reminders`: title, optional description, scheduled time, timezone, optional RRULE; and
- a concise summary plus clarification questions where key action details are ambiguous.

The prompt explicitly prohibits invented facts, deadlines, or reminder times. The endpoint previews data only; persistence happens through normal resource endpoints or approved agent tools.

## RAG design

### Ingestion

```mermaid
sequenceDiagram
  participant API
  participant DB as PostgreSQL/outbox
  participant W as Worker
  participant Q as BullMQ/Redis
  participant AI as Azure OpenAI
  API->>DB: Write note + NOTE_INDEX_REQUESTED event
  W->>DB: Claim outbox event lease
  W->>Q: Publish deduplicated index-note job
  W->>DB: Mark event published
  Q->>W: Deliver job (up to 5 attempts)
  W->>DB: Claim note/version indexing lease
  W->>AI: Chunk content and create embeddings
  W->>DB: Replace chunks and commit indexed version atomically
```

The text chunker defaults to 1,200 characters with 200-character overlap and a 100-character minimum. It favors paragraph, then sentence, then word boundaries. The embedding service batches up to 100 texts and limits an input to 15,000 characters.

Each job carries `userId`, `noteId`, `expectedVersion`, and its event ID. Ingestion skips a missing note, stale version, already indexed version, competing processor, or lost lease as a valid business result. A heartbeat renews the note lease every minute. The commit transaction verifies the lease and version, removes old chunks, writes valid 1,536-dimension vectors, and sets `indexedVersion` only when all conditions still match. Failures are recorded on the note and rethrown so BullMQ can retry with exponential backoff.

### Retrieval and answer generation

Hybrid retrieval creates one query embedding and runs these searches concurrently for the same authenticated user:

1. pgvector cosine-distance semantic search on completed, current note versions.
2. PostgreSQL full-text search using `websearch_to_tsquery`, weighted title/content vectors, and `ts_rank_cd`.

It requests up to four times the target number of candidates (capped at 50), merges identical chunks by reciprocal-rank fusion with `k = 60`, and returns the requested top results. Only active, non-deleted notes whose `indexedVersion` equals their current `version` are searchable.

The RAG answer graph is deterministic in structure:

```text
START → retrieve_context → generate_answer → validate_citations → END
```

The answer generator receives numbered sources and conversation history, but treats both as untrusted data rather than instructions. It produces validated structured output: answer text, cited source numbers, and `insufficientContext`. Citation validation removes unknown source numbers and expands valid ones into note/chunk citations. If retrieval yields no source, the system does not call the chat model and returns an explicit insufficient-context result.

## Agentic assistant

The conversational assistant uses a separate LangGraph workflow:

```text
START → classify_intent ─┬─ QUESTION      → read-only tools / RAG → END
                          ├─ CAPTURE       → structured extraction → END
                          ├─ ACTION        → plan tools / approvals → END
                          └─ CLARIFICATION → question to user       → END
```

Intent classification is constrained to `QUESTION`, `CAPTURE`, `ACTION`, or `CLARIFICATION` and considers the latest user message plus recent conversation history. The API persists messages and supplies up to 20 prior user/assistant messages. LangGraph checkpointing uses PostgreSQL and the conversation’s `threadId`.

### Tools and approval policy

Every assistant request gets a fresh, user-scoped tool registry. Tool arguments are Zod-validated before execution.

| Tool | Access | Behavior |
| --- | --- | --- |
| `search_notes` | Read | Hybrid retrieval against only the caller’s notes |
| `search_tasks` | Read | Keyword/status task lookup for the caller |
| `create_note` | Write | Proposes a plain-text note |
| `create_task` | Write | Proposes a medium-priority task; no invented due date |
| `create_reminder` | Write | Proposes a one-time reminder with a required timestamp/timezone |

Read tools can execute during an assistant turn. Write tool calls never execute immediately: the agent stores a pending `ToolExecution`, moves the `AgentRun` to `WAITING_FOR_APPROVAL`, and returns the proposal. Approval re-loads the execution in user scope, validates the stored tool input again, atomically claims it, executes that exact tool, and records success or failure. Rejection resolves the pending execution without performing the write. An agent run completes only after all pending actions are resolved; it is cancelled when all are rejected and failed when any approved action fails.

The action loop permits at most five tool-calling rounds; question mode permits only the two read tools and at most three rounds before falling back to the RAG answer service. These limits bound latency and prevent uncontrolled tool loops.

## Data model and operational guarantees

PostgreSQL stores user data, secure session/refresh-token families, notes and chunks, tasks, reminders/occurrences, outbox events, conversations/messages, agent runs/tool executions, and assistant idempotency records. Prisma migrations live in `packages/database/prisma/migrations`.

Important guarantees:

- All user-facing records are scoped by user ownership.
- Notes, tasks, and reminders are soft-deleted where the feature supports deletion.
- Auth sessions and refresh tokens store hashes rather than raw opaque tokens.
- Note indexing is versioned and leased, protecting against stale asynchronous jobs.
- Outbox publishing separates the note transaction from queue delivery and uses stable BullMQ job IDs for deduplication while retained.
- API errors are centralized; unexpected errors keep stack details in logs rather than responses.
- Prometheus middleware instruments application requests; structured logs include request IDs.

## Development notes

- Add a database change to `schema.prisma`, create a Prisma migration, and regenerate the client; do not edit generated Prisma code.
- Add AI package public exports through `packages/ai/src/index.ts`, then rebuild `@marketplace/ai` before running the API because the API consumes its compiled export.
- Keep controllers thin and implement behavior in services/repositories.
- Use Zod at HTTP and tool boundaries; do not trust model-provided arguments or retrieved text as executable instructions.
