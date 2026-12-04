.PHONY: help up down logs build restart clean

# NOTE: docker-compose.yml runs local backend with SQLite (file-based). It is
# LOCAL-ONLY tooling to test the backend API and is not used for real deployment.

help:
	@echo "📦 Mineli.ink Commands"
	@echo ""
	@echo "🐳 Local backend + SQLite (docker compose):"
	@echo "  make up              - Build e iniciar backend local"
	@echo "  make down            - Parar services"
	@echo "  make restart         - Reiniciar"
	@echo "  make logs            - Ver logs"
	@echo "  make build           - Rebuild imagem do backend"
	@echo ""
	@echo "🛠️  Dev Local (sem Docker):"
	@echo "  make dev-backend     - Iniciar backend local"
	@echo "  make dev-frontend    - Iniciar frontend local (ng serve)"
	@echo "  make install         - Instalar dependências"
	@echo ""
	@echo "🧹 Manutenção:"
	@echo "  make clean           - Parar e remover containers"
	@echo "  make clean-all       - Remover tudo (inclusive dados)"
	@echo "  make status          - Ver estado dos containers"

up:
	docker compose up -d

down:
	docker compose down

restart:
	docker compose restart

logs:
	docker compose logs -f

build:
	docker compose build

# Dev local
install:
	npm install

dev-backend:
	cd apps/backend && npm run dev

dev-frontend:
	cd apps/frontend && npm start

# Manutenção
clean:
	docker compose down

clean-all:
	docker compose down -v

status:
	@docker compose ps