# Marketplace backend (starter)

pnpm workspace. Only the API foundation exists so far: env validation, structured logging
with request IDs, helmet, CORS, rate limiting, health checks, central error handling and
graceful shutdown. No database, auth or business modules yet.

## Run

    pnpm install
    cp apps/api/.env.example apps/api/.env
    pnpm dev

    curl -i localhost:3000/healthz
    curl -i localhost:3000/v1/ping -H "X-Request-Id: my-test-id-12345"

## Scripts (from repo root)

- `pnpm dev` start with auto-reload (tsx)
- `pnpm typecheck` TypeScript check, no output
- `pnpm build` compile to apps/api/dist
- `pnpm start` run the compiled build

## Docker Commands
check images : docker ps
connect to db : docker exec -it marketplace-postgres psql -U postgres -d marketplace

## Run this from the repo root every time you add a public export to packages/ai/src/index.ts:
pnpm.cmd --filter @marketplace/ai build
pnpm.cmd --filter @marketplace/database typecheck
