# Guia de Desenvolvimento

## Pré-requisitos

- **Node.js** 22+ (desenvolvimento local)
- **Docker** + **Docker Compose** (opcional: backend local com SQLite)

## Desenvolvimento Local

```bash
# Instalar dependências
npm install

# Backend (porta 3000)
cd apps/backend && npm run dev

# Frontend (porta 4200)
cd apps/frontend && npm start
```

O frontend faz requests para `http://localhost:3000/api` em dev.

## Rodando backend com Docker (local, SQLite)

```bash
# 1. Criar .env na raiz
cat > .env << EOF
JWT_SECRET=seu_jwt_secret_seguro
EOF

# 2. Subir backend
make up
```

O `docker-compose.yml` da raiz sobe apenas `backend` (porta 3000) com SQLite local
(`DATABASE_URL=file:./dev.db`) — é uma ferramenta local, não é usada em nenhum deploy real. Continue usando `cd apps/frontend
&& npm start` para o frontend; ele não tem Dockerfile.

### Deploy real

- **Frontend**: Cloudflare Pages (build estático via `ng build`, sem container).
- **Backend**: DigitalOcean App Platform (builda `apps/backend/Dockerfile`
  diretamente; ver `.do/app.dev.yaml` / `.do/app.prod.yaml` e
  `.github/workflows/deploy.yml`).

## Variáveis de Ambiente

Criar `.env` na raiz do projeto:

| Variável | Descrição | Default |
|----------|-----------|---------|
| `DATABASE_URL` | URL do banco local SQLite | `file:./dev.db` |
| `JWT_SECRET` | Segredo JWT | change_this_secret |
| `JWT_EXPIRATION` | Expiração do token JWT | 7d |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google | obrigatório para login Google |
| `BCRYPT_ROUNDS` | Custo do hash da senha | 10 |
| `R2_BASE_URL` | URL pública base do bucket R2 das imagens de flashes (ex.: `https://pub-xxx.r2.dev`) | vazio |

## Lint e Formatação (Frontend)

```bash
cd apps/frontend
npm run check       # Prettier + ESLint (recomendado antes de commit)
npm run lint        # Apenas verificar
npm run format      # Apenas formatar
```

## OpenAPI

- Especificação disponível em `GET /api/openapi.json`
- Tipos frontend alinhados ao contrato em `src/app/core/api/openapi.types.ts`

## Troubleshooting

**Ver logs do backend (docker local):**
```bash
make logs
docker compose logs backend
```

**Rebuild total:**
```bash
make clean-all
make up
```

**Erro de banco local:**
Verifique se `DATABASE_URL` está no formato SQLite (`file:./dev.db`).