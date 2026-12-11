# Copilot Instructions for mineli.ink

These instructions define the default engineering standards Copilot should follow for this repository.

## 1) General Engineering Rules

- Prefer **clarity over cleverness** and make changes that are easy to review.
- Keep changes **small, focused, and reversible**.
- Do not introduce breaking changes without explicit note and migration guidance.
- Follow existing patterns in the codebase first; only introduce new patterns when there is a strong reason.
- Always handle errors explicitly. Avoid silent failures.
- Write code and naming in English.

## 2) Monorepo and Project Structure Standards

Use a predictable modular structure for both frontend and backend.

```text
apps/
  web/                    # Angular frontend app
  api/                    # Node backend app
libs/
  shared/                 # Cross-app shared types, constants, helpers
  ui/                     # Reusable Angular UI components
  domain/                 # Business rules/models independent of framework
  data-access/            # Prisma repositories, adapters, data mappers
docs/
  architecture/           # ADRs, diagrams, technical decisions
  api/                    # API contracts and integration notes
```

### Folder Responsibilities

- **apps/web**: Angular features, pages, route configs, app-level providers.
- **apps/api**: HTTP/API layer, auth, application services, integration with data-access.
- **libs/shared**: DTOs, enums, validation schemas, utility functions with no side effects.
- **libs/domain**: business logic and use cases (framework-agnostic).
- **libs/data-access**: Prisma schema, database services, repositories.

## 3) Angular Standards

### Architecture

- Use a **feature-first** structure:
  - `features/<feature-name>/` for feature pages and local components.
  - `shared/` for generic components, pipes, directives.
  - `core/` for singleton services, interceptors, guards, app config.
- Use **standalone components** where possible.
- Keep components lean; move business logic to services/facades/use-cases.

### State and Data Flow

- Prefer unidirectional data flow.
- Keep state local when possible; promote to shared/global only when multiple features need it.
- Derive UI state from domain data instead of duplicating state.

### Angular Coding Rules

- Strong typing only (`strict` friendly). Avoid `any`.
- Use `OnPush` change detection by default.
- Keep templates simple; complex logic belongs in TS.
- Prefer pure pipes and small reusable presentational components.
- Use route-level lazy loading for large feature areas.

### Angular Testing

- Unit test services, guards, pipes, and non-trivial components.
- Prefer behavior-oriented tests over implementation details.
- Keep test data explicit and minimal.

## 4) Node.js Backend Standards

### Architecture

Use layered boundaries:

1. **Controller/Route layer**: HTTP concerns only (request/response/validation mapping).
2. **Application layer**: use-cases/services orchestrating business flows.
3. **Domain layer**: business entities/rules.
4. **Data layer**: Prisma repositories and persistence details.

### API and Validation

- Version API routes (example: `/api/v1/...`).
- Validate all external input at boundaries.
- Return consistent error shapes with explicit codes/messages.
- Never leak internal errors or stack traces in production responses.

### Security and Reliability

- Enforce auth and authorization checks at route/use-case boundaries.
- Sanitize and validate all user input.
- Use rate limiting for sensitive endpoints.
- Use idempotency for write operations where retries are likely.

### Observability

- Use structured logs with request/context identifiers.
- Log at appropriate levels (`debug`, `info`, `warn`, `error`).
- Emit actionable errors with enough context for debugging.

## 5) Prisma Best Practices

- Keep schema normalized and explicit with named relations.
- Use migrations for all schema changes. Never mutate production schema manually.
- Add indexes for frequent query filters and join paths.
- Use transactions for multi-step writes requiring consistency.
- Select only needed fields (`select`/`include` intentionally).
- Avoid N+1 query patterns; batch or prefetch when needed.
- Model soft-delete explicitly (if required) and ensure query filters are consistent.
- Keep Prisma access in repository/data-access layer, not scattered across app code.

### Cloudflare D1 Migrations

- Write all database migrations for Cloudflare D1 compatibility; do not rely on SQLite features that D1 does not support.
- Keep migrations in `apps/backend/prisma/migrations` and compatible with the existing Prisma and Wrangler migration workflows.
- Review generated SQL for D1 restrictions, including unsupported functions, statements, and transaction or foreign-key behavior; do not assume local SQLite success proves D1 compatibility.
- Test new migrations against a local D1 database using Wrangler, including an upgrade from the previous schema and, when applicable, preservation of existing data.
- Never modify an already-applied migration. Add a new migration and document rollout, backup, and data migration requirements.
- Always create a rollback for every migration (for example a paired `down.sql` kept next to the migration) that restores the previous schema and data, and keep it D1 compatible.
- Test each rollback against a local D1 database using Wrangler, and document it in the migration notes. If a migration cannot be fully reversed (for example data loss), state this explicitly with the backup and recovery steps.

## 6) Clean Code and SOLID

### Clean Code

- Use intention-revealing names.
- Functions should do one thing and remain small.
- Remove dead code and commented-out blocks.
- Avoid deep nesting; use guard clauses/early returns.
- Prefer composition over duplication.

### SOLID Implementation Rules

- **S**ingle Responsibility: one reason to change per class/service.
- **O**pen/Closed: extend behavior via composition/strategy, avoid editing stable core logic.
- **L**iskov Substitution: derived implementations must preserve contracts.
- **I**nterface Segregation: prefer focused interfaces over broad generic ones.
- **D**ependency Inversion: depend on abstractions; inject concrete implementations.

## 7) Feature Delivery Standards

For each new feature:

1. Define scope and acceptance criteria.
2. Add or update DTOs/types/contracts.
3. Implement backend route + use-case + repository path.
4. Implement frontend feature UI + integration service.
5. Add validation and error handling paths.
6. Add/adjust tests for critical behavior.
7. Update docs for API/architecture when behavior changes.

## 8) Non-Negotiable Quality Gates

Before a change is considered done:

- Code compiles and linting passes.
- New/changed behavior is covered by suitable tests.
- No unchecked `any`, no silent catches, no hidden failures.
- Backward compatibility is preserved or migration steps are documented.
- Documentation is updated when API/domain behavior changes.
