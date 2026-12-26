.PHONY: help install dev-backend dev-frontend

help:
	@echo "📦 Mineli.ink Commands"
	@echo ""
	@echo "🛠️  Dev Local (Node + SQLite):"
	@echo "  make dev-backend     - Iniciar backend local"
	@echo "  make dev-frontend    - Iniciar frontend local (ng serve)"
	@echo "  make install         - Instalar dependências"

# Dev local
install:
	npm install

dev-backend:
	cd apps/backend && npm run dev

dev-frontend:
	cd apps/frontend && npm start
