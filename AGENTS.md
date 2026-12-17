# Marketplace project context

You are working in the `marketplace` repository, a pnpm TypeScript monorepo. Treat this document as the project's architectural source of truth. Before editing, inspect the relevant existing module and follow its conventions.

## Workspace layout

- `apps/api` - Express 5 HTTP API (`@app/api`)
- `apps/worker` - background worker (`@marketplace/worker`)
- `packages/ai` - AI, extraction, intent classification, and RAG (`@marketplace/ai`)
- `packages/database` - Prisma schema, generated Prisma client, and repositories (`@marketplace/database`)
- `packages/queue` - queue abstractions/integration
- `monitoring` - observability assets

The repository uses Node.js 20+ and pnpm workspaces.

## API structure

Use the existing module pattern in `apps/api/src/modules/<feature>/`:

- `<feature>.routes.ts` - Express route definitions
- `<feature>.controller.ts` - request/response handling
- `<feature>.service.ts` - application/business logic
- `<feature>.schemas.ts` - Zod request validation

Other API locations:

- `config/` - environment, database, Redis, rate limits
- `middleware/` - authentication, CSRF, validation, error handling
- `routes/v1.ts` - mounts versioned routes
- `shared/` - errors, lifecycle, logging
- `infrastructure/monitoring/` - metrics and monitoring

Rules:

- Validate request body, query, and params with Zod before controllers.
- Keep controllers thin; put business logic in services.
- Require authentication and CSRF where established route patterns require them.
- Return errors through the existing error middleware; do not create one-off response formats.
- Reuse existing repositories and services instead of direct database calls from controllers.

## Database and Prisma

- Prisma schema: `packages/database/prisma/schema.prisma`
- Migrations: `packages/database/prisma/migrations/`
- Repository implementations: `packages/database/src/repositories/`
- Generated Prisma client: `packages/database/src/generated/prisma/`

Rules:

- Do not manually edit `src/generated/prisma`.
- Add schema changes in `schema.prisma`, then create a migration and regenerate Prisma.
- Every Prisma relation needs fields on both related models.
- Use `@map(...)` for the project's snake_case database column names.
- Use repositories from `@marketplace/database`; do not add raw Prisma access in API controllers.
- Preserve existing names, relation mappings, indexes, and cascade behavior unless the task specifically requires changing them.

Useful commands:

```bash
pnpm --filter @marketplace/database db:format
pnpm --filter @marketplace/database db:generate
pnpm --filter @marketplace/database db:migrate
```

## AI package

`packages/ai/src` contains:

- `assistant/intent/` - intent classification
- `assistant/graph/` - LangGraph assistant routing graph
- `extraction/` - capture extraction and normalization
- `providers/azure/` - Azure OpenAI provider
- `rag/` - retrieval, embeddings, ingestion, answer generation, and RAG graph

Rules:

- Keep provider-independent interfaces in `providers/ai-provider.interface.ts`.
- Use the project `ChatMessage` type, not OpenAI SDK message parameter types, at provider boundaries.
- LangGraph state fields use `Annotation`; reducers must include `value` when a reducer config object is used.
- Validate required runtime inputs before calling `.trim()` or external services.
- The API imports `@marketplace/ai` through its compiled package export, so rebuild `@marketplace/ai` after AI-package runtime changes.

Useful commands:

```bash
pnpm --filter @marketplace/ai typecheck
pnpm --filter @marketplace/ai build
```

## Quality rules

- Make the smallest change that solves the requested problem.
- Do not rewrite unrelated code or alter existing behavior without explaining why.
- Preserve TypeScript strictness; do not silence errors with `any`, unsafe casts, or `@ts-ignore`.
- Prefer existing project patterns over introducing new architectures.
- Run the narrowest relevant typecheck after changes. Run workspace typecheck for cross-package changes:

```bash
pnpm typecheck
```

- When diagnosing an error, distinguish normal logs, such as Prisma query logging, from the actual error and stack trace.
- If the request references code not present in the checked-out project, say so and ask for the current file or model rather than inventing missing project structure.
