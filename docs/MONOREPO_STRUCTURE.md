# Monorepo - Mineli.ink

## Estrutura

```
mineli-ink/
├── apps/
│   ├── backend/       # Express + Prisma API
│   │   ├── src/server.ts  # Entry point
│   │   ├── package.json
│   │   ├── Dockerfile    # Used by DigitalOcean App Platform
│   │   └── src/openapi/spec.ts
│   └── frontend/      # Angular 22 (deploys to Cloudflare Pages, no Dockerfile)
│       ├── src/
│       ├── package.json
│       └── angular.json
├── package.json       # Workspace root
├── docker-compose.yml # Local-only: backend + SQLite (file-based)
└── Makefile
```

## Workspaces

O root `package.json` define workspaces:
```json
{ "workspaces": ["apps/*"] }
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
3. Adicionar service no `docker-compose.yml` (se necessário)
4. Rodar `npm install` na raiz

## Comunicação

```
Frontend (4200) → Backend API (3000) → SQLite (local file / D1 in Cloudflare)
```