# Guia de Desenvolvimento

## Pré-requisitos

- **Node.js** 22+ (desenvolvimento local)

## Desenvolvimento Local

O único modo suportado de execução local é **Node + SQLite**, com o frontend
Angular servido separadamente. Não é necessário iniciar um servidor de banco:
o Prisma lê e grava o arquivo SQLite definido em `DATABASE_URL`.
Docker e a emulação local de D1 não fazem parte deste fluxo.
Cloudflare Worker + D1 continua sendo usado nos ambientes remotos.

```bash
# Na raiz do projeto, instalar dependências e configurar o backend
npm install
cp apps/backend/.env.example apps/backend/.env

# Edite apps/backend/.env com os valores necessários.
# Em um terminal, inicialize o banco local e inicie o backend (porta 3000):
cd apps/backend
npm run prisma:generate
# A sequência consolidada exige banco vazio na primeira aplicação.
npm run prisma:migrate:deploy
npm run dev

# Em outro terminal, a partir da raiz, inicie o frontend (porta 4200):
cd apps/frontend && npm start
```

No dev, o frontend usa `apiUrl: '/api'` e o `ng serve` proxy (`proxy.conf.json`)
encaminha as requisições para `http://localhost:3000`.

O catálogo de flashes mostra inicialmente duas linhas no desktop e quatro
cartões no mobile. Cada clique em «Ver mais» adiciona a mesma quantidade;
«Ver menos» aparece quando todos os cartões estão visíveis e restaura a
quantidade inicial. A página `/account` não está disponível e usa a rota 404;
a sessão e a página de pedidos permanecem disponíveis.

Validação rápida após subir backend + frontend:

```bash
# Terminal do backend (ou outro terminal com backend ativo na porta 3000)
curl -i http://localhost:3000/api/auth/google/config
```

Resultados esperados:
- `200` com `{"success":true,"data":{"clientId":"..."}}` quando `GOOGLE_CLIENT_ID` está definido.
- `500` quando `GOOGLE_CLIENT_ID` estiver ausente.
- **Não** deve retornar `Cannot GET /api/auth/google/config` quando backend correto está ativo.

O `DATABASE_URL="file:./dev.db"` do exemplo aponta para
`apps/backend/prisma/dev.db`, relativo ao schema Prisma. Esse arquivo SQLite é
local e independente dos bancos Cloudflare D1 de desenvolvimento e produção.
As migrations criam as tabelas e inserem dados iniciais; o backend Node verifica
se as tabelas e colunas esperadas existem antes de aceitar requisições. Essa
verificação não substitui a conferência do histórico de migrations.

## Migrations iniciais

### Convenções de nomes e datas

Tabelas usam nomes singulares em `snake_case` (`user`, `product`,
`google_places_usage`). Colunas, índices e constraints também usam `snake_case`
(`image_urls`, `created_at`, `product_category_id_fkey`). Os modelos Prisma
mantêm `PascalCase` e os campos Node/API mantêm `camelCase`, com `@@map` e `@map`
para ligar as duas convenções. Por exemplo, `Product.imageUrls` corresponde a
`product.image_urls`. `sub_category.name` segue o mesmo nome de coluna que
`category.name`.

Todos os campos de data persistidos usam `DateTime` no Prisma e `DATETIME` no
schema SQLite/D1; o Node trabalha com objetos `Date` em UTC. As datas de criação
usam `@default(now())` e as de atualização `@updatedAt`. A auditoria segue esse
mesmo padrão, sem prefixos textuais próprios.

As migrations seguem `<timestamp>_<nome_descritivo_em_snake_case>`, com
`migration.sql` e `down.sql` por pasta. Schema, seed, rollback e SQL direto
precisam usar os mesmos nomes mapeados. Nunca modifique uma migration aplicada;
para bancos existentes, uma alteração de nomes exige nova migration reversível.

`apps/backend/prisma/migrations` contém as migrations automáticas:
`20261223130000_init_schema`, com todas as tabelas, índices e relações do
`schema.prisma`, e `20261223130100_seed_initial_data`, com os dados iniciais.
Cada uma possui `down.sql`; não existe comando separado de bootstrap.

O seed reproduz as quatro categorias (`FLASH`, `PRINT`, `BANDEIRA` e `MADEIRA`), quatro subcategorias, incluindo `borboletas`, seis produtos e
suas seis associações originais, com as imagens em JSON. As categorias iniciais
recebem IDs fixos para identificar os registros no rollback; no histórico
anterior esses IDs eram gerados dinamicamente. `category.updated_at` não possui
default SQL: o Prisma o preenche na criação e nas alterações diretas da
categoria, não nas mudanças de produto.

**Esta sequência exige uma primeira aplicação sobre banco vazio.** Apagar
somente o histórico de migrations não remove as tabelas da aplicação.
O SQLite local e os bancos D1 remotos são independentes. Pare tráfego
e deploys, confirme o alvo e preserve um backup verificável antes da preparação
manual de qualquer banco usado. Nenhum comando abaixo apaga bancos ou volumes.
Não aplique a nova sequência sobre as tabelas e o histórico anteriores.

Para SQLite, na raiz:

```bash
DATABASE_URL="file:/caminho/absoluto/novo.db" npm run prisma:migrate:deploy --workspace @mineli-ink/backend
```

Para D1, em `apps/frontend`, escolha o ambiente correto:

```bash
# Remoto de desenvolvimento, após preparar o banco vazio
npm exec -- wrangler d1 migrations apply mineli-db-dev --env dev --remote
```

O deploy existente aplica as migrations automaticamente. O journal contém somente as
migrations realmente aplicadas: `_prisma_migrations` no SQLite e
`d1_migrations` no D1. Não há reconciliação fictícia do histórico nem execução
do seed a cada deploy. As próximas migrations seguem os mesmos comandos.

Antes de executar os `down.sql`, faça e verifique um backup, interrompa as
escritas e reverta primeiro o seed e, por fim, o schema. Os scripts recusam o
rollback quando existem dados ou alterações que seriam perdidos, incluindo
auditorias; não apague esses dados para contornar a proteção. Se for necessário
recuperar um estado anterior, restaure o backup e mantenha o journal de
migrations consistente com o schema restaurado.

No painel de criação, as imagens são enviadas somente ao salvar um produto
válido; até cinco imagens podem ser mantidas por produto, com limite de 10 MiB
por ficheiro enviado. Imagens existentes
removidas do formulário são apenas desvinculadas. O R2 e o banco não compartilham
transação: um envio concluído é reutilizado ao tentar salvar novamente na mesma
sessão, mas abandonar uma tentativa ou alterar ficheiros/categoria pode deixar
objetos órfãos que exigem revisão operacional.

No Worker, o upload usa diretamente o binding `MINELI_MEDIA`, sem precisar de
`R2_ORIGIN_URL`. O backend Node mantém o envio HTTP configurado por essa URL.
Falhas de armazenamento são registradas com a chave do objeto e a causa, sem
incluir cookies, tokens ou o conteúdo do ficheiro. No D1, criação e edição de
produtos e suas subcategorias são persistidas atomicamente com `D1Database.batch`,
sem transações interativas do Prisma.

O registro e o login Google usam consultas e uma única escrita atômica, sem
transações interativas, que não são suportadas pelo D1. A restrição de email
único continua protegendo criações concorrentes. O header
`Cross-Origin-Opener-Policy: same-origin-allow-popups` permite a comunicação com
o popup do Google Identity Services.

As rotas com restrição de perfil consultam o perfil atual no banco depois de
validar a sessão. Alterações de `client` para `admin` (ou o inverso) passam a valer
nas próximas requisições, sem depender do perfil gravado anteriormente no JWT.
Uma sessão de um usuário removido não pode acessar essas rotas.

Novas categorias e subcategorias são informadas no formulário e processadas
somente ao salvar um produto válido. A subcategoria é criada na transação do
produto; a categoria usa uma operação separada e pode permanecer criada se o
salvamento posterior falhar. Na mesma sessão, uma nova tentativa reutiliza a
categoria já criada.

### Disponibilidade e auditoria de pedidos

No seletor de disponibilidade, clicar no nome ou em qualquer ponto da linha da
opção alterna o checkbox. Opções desabilitadas continuam sem aceitar seleção.
O modal de pedido de flash usa largura máxima de 60rem no desktop para acomodar
os três seletores lado a lado; o layout mobile permanece inalterado.

Os pedidos de orçamento (`POST /api/booking/submit`, multipart) e de flash
(`POST /api/flashes/{id}/request`, JSON) exigem `availabilityYear`,
`availabilityMonths`, `availabilityWeekdays` e `availabilityDayPeriods`.
O ano deve ser o ano UTC atual; os meses (1–12), dias (2, 3, 5 ou 6) e
períodos (`morning` ou `afternoon`) devem ter pelo menos uma opção cada.
Cada mês e dia escolhido precisa corresponder a uma data a partir de amanhã,
em UTC. Em 31 de dezembro não há datas válidas até o novo ano. Os emails
incluem os quatro campos. Esta alteração é incompatível com clientes antigos;
atualize consumidores e publique-os coordenadamente com a API.

Somente os pedidos de **orçamento** geram novas entradas em `request_audit`;
pedidos de flash continuam sendo enviados por email, sem criar auditoria.
Registos de flash existentes não são apagados por esta alteração e continuam
sujeitos à retenção de 90 dias.

`request_audit` contém informações pessoais dos pedidos e do email em `message`
JSON, além de tipo, estado e datas `DateTime` em UTC. Acesse apenas com as
permissões administrativas adequadas e proteja backups e logs. Para investigação
no banco apropriado, consulte, por exemplo:

```sql
SELECT id, type, status, created_at, updated_at, message
FROM request_audit ORDER BY created_at DESC LIMIT 50;
```

`pending` é gravado antes do envio; `sent` significa aceite pelo Resend, não
entrega confirmada; `failed` regista erro seguro de envio. Um `pending` pode
representar uma interrupção ou falha ao atualizar um envio já aceite. Não há
reenvio automático: verificar o provedor antes de qualquer ação manual evita
duplicação. Anexos guardam apenas nome, tipo, tamanho e papel, não seu conteúdo,
e não podem ser recuperados da auditoria. O banco e os backups podem conter
dados sensíveis, pelo que devem seguir a política de privacidade aplicável.
Por segurança, erros do Resend preservam o status e códigos reconhecidos com
uma descrição segura; o texto livre retornado pelo provedor não é armazenado.
Falhas de envio também geram o log `Failed to send request email`, com o id da
auditoria, o código e o status do provedor, sem dados do cliente ou credenciais.
Para investigar um `503 EMAIL_UNAVAILABLE`, consulte apenas o diagnóstico:

```sql
SELECT id, json_extract(message, '$.providerError') AS provider_error
FROM request_audit
WHERE type = 'booking' AND status = 'failed'
ORDER BY created_at DESC LIMIT 1;
```

`not_configured` indica ausência de `BOOKING_RECIPIENT_EMAIL`, `RESEND_API_KEY`
ou `RESEND_FROM_EMAIL` no ambiente do Worker; `invalid_recipient` indica um
destinatário de orçamento inválido. Para rejeições do Resend, verifique o código/status retornado,
as permissões da chave e se o domínio do remetente está verificado no provedor.
`transport_error` indica falha de transporte ou uma exceção inesperada durante
a preparação/envio do email. Se a auditoria inicial falhar, o envio não ocorre;
nesse caso, procure o log `Failed to create request audit` e verifique o D1.

Os registos são apagados após 90 dias: no Node, no arranque e diariamente; no
Worker, no cron diário. A limpeza depende da disponibilidade do serviço e do
banco. Monitore os logs de falha de limpeza e de atualização da auditoria.

O cadastro e a redefinição de senha exigem pelo menos 12 pontos de código
Unicode, incluindo uma letra maiúscula, um dígito decimal e um símbolo ou sinal
de pontuação. Espaços e letras acentuadas não contam como símbolo. Esta regra
substitui o mínimo anterior de oito caracteres: clientes da API devem ser
atualizados para enviar senhas compatíveis. O login não aplica a nova regra a
senhas existentes.

No desktop, o header oculta a navegação de páginas nas rotas `/login`,
`/register` e `/forgot-password`, incluindo URLs com query string ou fragmento.
O menu do utilizador e os controlos de idioma/tema permanecem disponíveis.
No mobile, a navegação de páginas mantém o comportamento habitual.

### Contrato de erros da API

O perfil do utilizador autenticado é consultado com `GET /api/auth/user`. A rota
`GET /api/auth/me` foi removida, sem alias: atualize frontend e clientes
externos junto com o backend.

O login, registo, Google e redefinição de senha devolvem `data.user` e definem
o cookie `mineli_session` com `HttpOnly`, `SameSite=Lax`, `Path=/api` e validade
até expirar o JWT; em HTTPS também tem `Secure`. O navegador restaura o perfil
com `/api/auth/user` e não guarda credenciais ou perfil no `localStorage`.

Esta alteração quebra clientes que dependiam de `data.token`: atualize-os para
manter e enviar cookies; tokens Bearer já existentes continuam aceitos até
expirarem. `POST /api/auth/logout` limpa o cookie, mas não revoga uma cópia
anterior do JWT. Proteja cookies e tokens contra acesso indevido.

Para impedir CSRF, escritas com cookie e endpoints que iniciam ou terminam
sessões exigem `Origin` confiável (ou `Referer` quando não há `Origin`).
Configure `CORS_ORIGIN` como a origem exata do frontend, incluindo protocolo e
porta, e use HTTPS fora do desenvolvimento local. O Worker serve frontend e API
na mesma origem. O Node permite credenciais CORS para a origem configurada; em
desenvolvimento, frontend e API devem usar o mesmo hostname.

O pacote privado `@mineli-ink/shared` em `libs/shared` define os códigos e tipos
partilhados. Os scripts de build e teste dos aplicativos compilam esse pacote
automaticamente; após alterar seus arquivos durante o desenvolvimento, execute
`npm run build --workspace @mineli-ink/shared` antes de usar os novos valores.

As respostas de erro possuem o seguinte formato:

```json
{
  "success": false,
  "code": "VALIDATION_FAILED",
  "message": "Validation error",
  "details": [
    { "field": "password", "code": "PASSWORD_UPPERCASE", "message": "Password must contain an uppercase letter" },
    { "field": "password", "code": "PASSWORD_NUMBER", "message": "Password must contain a number" }
  ]
}
```

`code` identifica a causa de forma estável e não deve ser interpretado a partir
de `message`; detalhes podem ser omitidos quando não há erros de campo, e
`field` vazio representa a raiz da entrada. O catálogo de códigos principais e
de validação encontra-se em `libs/shared/src/index.ts` e no OpenAPI. Novos
códigos devem ser acrescentados sem alterar o significado dos existentes e
receber traduções nos três idiomas. O frontend usa uma mensagem genérica para
códigos desconhecidos, respostas inválidas e falhas de rede.

**Migração incompatível:** a versão do documento OpenAPI passou para `2.0.0` e
os campos antigos `error` e `errors` foram removidos.
Atualize clientes para `code`, `message` e `details`, sem comparar mensagens,
e implante frontend, backend e consumidores externos de forma coordenada.
Para rollback, reverta todos os consumidores e o backend para versões que usem o
mesmo formato; respostas de sucesso não mudam.

Para verificar o histórico, execute `npm exec -- prisma migrate status` em
`apps/backend`. Antes de migrar um banco existente, confirme o `DATABASE_URL`,
faça um backup e verifique seu histórico. Não use `prisma migrate reset` para
resolver esse erro: ele apaga os dados.

## Estado das integrações

O contador mensal do Google Places e o cache da galeria Instagram são gravados
no SQLite local ou no D1 correspondente, não em `.cache`. As variáveis
`GOOGLE_PLACES_USAGE_FILE_PATH` e `PHOTO_GALLERY_CACHE_FILE_PATH` deixaram de
ser usadas. A leitura ou gravação falha explicitamente se o banco estiver
indisponível; o contador é atualizado atomicamente antes de chamar o Google.

**Antes do primeiro deploy**, aplique as duas migrations iniciais ao banco
vazio do ambiente correto. O schema cria as tabelas de integração vazias:
ele **não importa** o histórico dos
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

### Painel e subcategorias

A página administrativa agora é `/admin/board` e a API usa
`/api/admin/board/...`. Subcategorias são compartilhadas entre produtos, sem
vínculo próprio a uma categoria. A listagem administrativa usa
`/api/admin/board/sub-categories` e produtos usam `subCategoryNames`.
O filtro público usa `/api/flashes/sub-categories` e
`GET /api/flashes?subCategory=...`.

Os endereços e campos anteriores (`admin/dashboard`, `admin/catalog`, `themes`,
`theme` e `themeNames`) não são mais aceitos. Atualize links, consumidores e
eventos de automação pendentes. O schema inicial já usa os nomes novos;
siga as instruções de backup e implantação na secção
[Migrations iniciais](#migrations-iniciais).

## Variáveis de Ambiente

Configure `apps/backend/.env` a partir de `apps/backend/.env.example`.

| Variável | Descrição | Default |
|----------|-----------|---------|
| `DATABASE_URL` | URL do banco SQLite local, por exemplo `file:./dev.db` | sem default |
| `JWT_SECRET` | Segredo JWT | obrigatório |
| `JWT_EXPIRATION` | Expiração do token JWT | obrigatório |
| `RESEND_API_KEY` | Chave da API Resend | obrigatório para envio de email |
| `RESEND_FROM_EMAIL` | Remetente de um domínio verificado no Resend | obrigatório para envio de email |
| `BOOKING_RECIPIENT_EMAIL` | Caixa que recebe os pedidos de orçamento | obrigatório para orçamento |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google | obrigatório para login Google |
| `BCRYPT_ROUNDS` | Custo do hash da senha | 10 |
| `R2_BASE_URL` | Path público de mídia retornado pelas APIs (recomendado: `/api/media`) | `/api/media` |
| `R2_ORIGIN_URL` | Origem real do storage usada pelo proxy Node em `/api/media` (secret) | vazio |
| `GOOGLE_PLACES_FETCH_ENABLED` | Habilita/desabilita chamadas externas ao Google Places Details | `true` |
| `GITHUB_DISPATCH_TOKEN` | Token com permissão de dispatch/PR no repositório | sem default |
| `GITHUB_DISPATCH_EVENT_TYPE` | Tipo do evento disparado para automação de i18n | `i18n_term_created` |

Não há remetente padrão: configure um endereço de domínio verificado antes de
enviar emails. Sem chave ou remetente configurado, os pedidos
de orçamento e flash retornam `503 EMAIL_UNAVAILABLE`; a recuperação de senha
retorna o erro próprio de indisponibilidade.

Configure `BOOKING_RECIPIENT_EMAIL` separadamente em cada ambiente antes do
deploy, ou os novos pedidos de orçamento retornarão `503 EMAIL_UNAVAILABLE`.
O destinatário pode ser Gmail e não precisa ser o remetente verificado; as
respostas seguem para o email do cliente. Pedidos de flash continuam sendo
enviados para `RESEND_FROM_EMAIL`. Consulte o README para configurar o secret
do Worker de desenvolvimento.

Configure `GOOGLE_CLIENT_ID` como secret no Worker de produção e no Worker de
dev separadamente, conforme os comandos do README. Em desenvolvimento Node,
use `apps/backend/.env`. A API pública `GET /api/auth/google/config` entrega
somente o Client ID ao navegador; ele não é confidencial e não deve ser
confundido com o client secret do OAuth, que nunca deve ser enviado ao frontend.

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

### Trigger de automação de i18n

Com `ADMIN_API_TOKEN` e `GITHUB_DISPATCH_TOKEN` configurados, o backend aceita:

`POST /api/automation/i18n/entries`

Payload:

```json
{
  "entityType": "sub-category",
  "value": "Botânica Marinha",
  "key": "botanica_marinha",
  "sourceLocale": "pt-BR"
}
```

Esse endpoint dispara um `repository_dispatch` para o workflow
`.github/workflows/i18n-automation.yml`, que gera traduções nos JSONs de i18n,
commita as alterações e abre PRs para `dev` e `main`. O repositório de destino
é fixo em `Fleemings/mineli.ink`.

## Lint e Formatação (Frontend)

### Fotos dos flashes

Os produtos armazenam apenas `imageUrls` como um array JSON ordenado de paths relativos
do R2 na coluna SQL `product.image_urls` (`Product.imageUrls` no Prisma). O schema e o seed iniciais já utilizam esse
formato. Gere o Prisma Client antes de publicar o backend; consulte
[Migrations iniciais](#migrations-iniciais) para backup, rollout e rollback.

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

**Ver logs do backend local:**
Os logs aparecem no terminal em que `npm run dev` está sendo executado.

**Ver logs do Worker no Cloudflare:**
Após o deploy, acesse **Workers & Pages → Worker → Observability** e selecione
`minelisilva-dev` ou `minelisilva`. O Wrangler habilita Workers Logs nos dois
ambientes, com amostragem de 100% e remoção das query strings das URLs. Logs
personalizados ainda devem evitar dados sensíveis. A retenção e os custos
dependem do plano e do volume; ajuste a amostragem se necessário. Traces não
estão habilitados no dev; em produção, os traces estão habilitados com amostragem
de 100%.

**Rebuild do backend sem remover dados:**
```bash
cd apps/backend
npm run build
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