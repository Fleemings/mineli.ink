# Monorepo - Mineli.ink

## Estrutura

```
mineli-ink/
├── apps/
│   ├── backend/       # Express + Prisma API
│   │   ├── src/server.ts  # Entry point
│   │   ├── package.json
│   │   └── src/openapi/spec.ts
│   └── frontend/      # Angular 22 + Cloudflare Worker deployment
│       ├── src/
│       ├── package.json
│       ├── angular.json
│       ├── worker.ts
│       └── wrangler.jsonc
├── libs/
│   └── shared/        # Shared contracts and helpers
├── package.json       # Workspace root
└── Makefile
```

## Workspaces

O root `package.json` define workspaces:
```json
{ "workspaces": ["libs/*", "apps/*"] }
```

Comandos:
```bash
npm install                      # Instala tudo
npm install -w apps/backend      # Instala em workspace específica
npm run dev -w apps/backend      # Roda em workspace específica
npm run build --workspaces --if-present
```

## OpenAPI Integration

O contrato entre frontend e backend fica no endpoint `GET /api/openapi.json`, gerado pelo backend em `apps/backend/src/openapi/spec.ts`.

## Adicionar Nova AppComponent

1. Criar pasta em `apps/nova-app/`
2. Criar `package.json` com nome `@mineli-ink/nova-app`
3. Rodar `npm install` na raiz

## Comunicação

```
Local: Frontend (4200) → Node Backend API (3000) → SQLite file
Remote: Cloudflare Worker (frontend + API) → D1
```

O desenvolvimento local usa apenas Node + SQLite, sem Docker ou emulação D1.