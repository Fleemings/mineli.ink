# Guia de Desenvolvimento

## Pré-requisitos

- **Node.js** 22+ (desenvolvimento local)
- **Docker** + **Docker Compose** (opcional: backend local com SQLite)

## Desenvolvimento Local

```bash
# Na raiz do projeto, instalar dependências e configurar o backend
npm install
cp apps/backend/.env.example apps/backend/.env

# Edite apps/backend/.env com os valores necessários.
# Em um terminal, inicialize o banco local e inicie o backend (porta 3000):
cd apps/backend
npm run prisma:generate
npm run prisma:migrate:deploy
npm run dev

# Em outro terminal, a partir da raiz, inicie o frontend (porta 4200):
cd apps/frontend && npm start
```

O frontend faz requests para `http://localhost:3000/api` em dev.

O `DATABASE_URL="file:./dev.db"` do exemplo aponta para
`apps/backend/prisma/dev.db`, relativo ao schema Prisma. Esse arquivo SQLite é
local e independente dos bancos Cloudflare D1 de desenvolvimento e produção.
As migrations criam as tabelas e inserem dados iniciais; o backend Node verifica
se as tabelas e colunas esperadas existem antes de aceitar requisições. Essa
verificação não substitui a conferência do histórico de migrations.

Para verificar o histórico, execute `npm exec -- prisma migrate status` em
`apps/backend`. Antes de migrar um banco existente, confirme o `DATABASE_URL`,
faça um backup e verifique seu histórico. Não use `prisma migrate reset` para
resolver esse erro: ele apaga os dados.

## Docker local

Configure `apps/backend/.env` a partir do exemplo, caso ainda não exista, e
preencha ao menos `JWT_SECRET` e as variáveis das funcionalidades que usará.
Não sobrescreva um `.env` existente. Na raiz do projeto:

```bash
docker compose up --build
```

O Compose também lê o `.env` da raiz, se existir; valores de
`apps/backend/.env` têm precedência. O Compose fixa `DATABASE_URL` para o
SQLite no volume Docker `backend-data`, separado de `apps/backend/prisma/dev.db`
e do D1. Na inicialização, executa `prisma migrate deploy` antes da API;
as migrations incluem os produtos e tags iniciais. Se a migration falhar,
o backend não é iniciado.

O volume preserva os dados entre reinícios e `docker compose down`. Não use
`docker compose down -v` ou `make clean-all` se quiser preservá-los. Antes de
atualizar migrations em um banco existente, faça backup do volume e verifique
o histórico. O frontend continua sendo iniciado separadamente.

### Estado das integrações

O contador mensal do Google Places e o cache da galeria Instagram são gravados
no SQLite local ou no D1 correspondente, não em `.cache`. As variáveis
`GOOGLE_PLACES_USAGE_FILE_PATH` e `PHOTO_GALLERY_CACHE_FILE_PATH` deixaram de
ser usadas. A leitura ou gravação falha explicitamente se o banco estiver
indisponível; o contador é atualizado atomicamente antes de chamar o Google.

**Antes do deploy em produção**, aplique a migration
`20261208230000_add_integration_state` ao D1, após backup e verificação do
ambiente. A migration cria tabelas vazias: ela **não importa** o histórico dos
arquivos antigos. Reconcilie o consumo do mês atual com o Google Cloud e
registre-o em `GooglePlacesUsage` antes de liberar requisições. Configure também
quotas e alertas no Google Cloud: o contador da aplicação não contabiliza
chamadas externas ou anteriores à migração.

O cache antigo de Instagram também não é importado automaticamente. Preserve-o
antes da migração; o novo cache começará vazio até uma sincronização ou
importação de snapshot bem-sucedida. Instabilidades de provedores externos ainda
podem acontecer e devem ser monitoradas.

### Deploy real

- **Frontend e API**: Cloudflare Worker com D1, conforme o `README.md` e
  `.github/workflows/deploy.yml`. O deploy D1 aplica migrations separadamente;
  o banco SQLite local não altera os bancos remotos.

## Variáveis de Ambiente

Configure `apps/backend/.env` a partir de `apps/backend/.env.example`. No
Docker, `DATABASE_URL`, `NODE_ENV` e `PORT` são definidos pelo Compose:

| Variável | Descrição | Default |
|----------|-----------|---------|
| `DATABASE_URL` | URL do banco SQLite; no Docker, `file:/data/dev.db` | sem default |
| `JWT_SECRET` | Segredo JWT | obrigatório |
| `JWT_EXPIRATION` | Expiração do token JWT | obrigatório |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google | obrigatório para login Google |
| `BCRYPT_ROUNDS` | Custo do hash da senha | 10 |
| `R2_BASE_URL` | Path público de mídia retornado pelas APIs (recomendado: `/api/media`) | `/api/media` |
| `R2_ORIGIN_URL` | Origem real do storage usada pelo proxy Node em `/api/media` (secret) | vazio |
| `GOOGLE_PLACES_FETCH_ENABLED` | Habilita/desabilita chamadas externas ao Google Places Details | `true` |

No Worker de dev, configure `GOOGLE_PLACES_PLACE_ID_SECRET` e
`PHOTO_GALLERY_DATASET_ID_SECRET` como secrets no Cloudflare. Esses nomes têm
prioridade sobre as variáveis legadas `GOOGLE_PLACES_PLACE_ID` e
`PHOTO_GALLERY_DATASET_ID`, ainda usadas na configuração de produção. Para
migrar produção, crie os secrets correspondentes antes de remover as variáveis
legadas do Wrangler. O `database_id` continua no binding D1 do Wrangler: um
secret de texto não substitui esse binding.

Para sincronizar o Instagram, configure também `PHOTO_GALLERY_INSTAGRAM_URL`.
Sem o dataset ID ou a URL, a sincronização registra um erro e não inicia uma
coleta; ela não tenta um dataset alternativo.

## Lint e Formatação (Frontend)

### Fotos dos flashes

Os produtos armazenam apenas `imageUrls` como um array JSON ordenado de paths relativos
do R2 na coluna `Product.imageUrls`. Aplique a migration
`20261212130000_product_image_paths_json` e gere o Prisma Client antes de publicar
o backend. Consulte o README da migration para backup, rollout e rollback.

`GET /api/flashes` retorna apenas `imageUrls` com todas as fotos.
O campo singular foi removido; publique backend e frontend juntos.
Cards e lightbox usam o mesmo carrossel, com
setas, teclado e gesto horizontal. A galeria de arte mantém os slides de grupos de
posts, navegáveis por setas ou gesto. O gesto vertical continua rolando a página.
Mocks usam arrays de fotos, mas `enableMockData` permanece desativado.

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

**Rebuild sem remover dados:**
```bash
docker compose up --build
```

**Erro de banco local:**
Confirme o arquivo apontado por `DATABASE_URL` e, em `apps/backend`, execute
`npm exec -- prisma migrate status`. Para um banco local novo ou vazio, execute
`npm run prisma:migrate:deploy`. Para um banco existente, faça backup e avalie
o histórico antes de aplicar migrations.

**Instagram: Bright Data retorna 502:**
O código HTTP indica falha no gateway ou no serviço upstream da Bright Data,
não identifica por si só a causa. Confira o status e os logs do provedor, a
configuração de `PHOTO_GALLERY_DATASET_ID` e a disponibilidade do dataset.
O backend preserva os posts já carregados e registra a falha; se não houver
cache, a galeria permanece vazia até uma sincronização bem-sucedida. Não repita
automaticamente a requisição de scraping sem confirmar a política de cobrança
e idempotência do provedor.