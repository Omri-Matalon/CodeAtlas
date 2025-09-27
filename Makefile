.PHONY: setup dev build start demo clean install-deps

# Setup the development environment
setup:
	@echo "Setting up CodeAtlas development environment..."
	@cd app && pnpm install
	@echo "✅ Setup complete!"

# Install dependencies
install-deps:
	@echo "Installing dependencies..."
	@cd app && pnpm install
	@echo "✅ Dependencies installed!"

# Start development server
dev:
	@echo "Starting development server..."
	@cd app && pnpm dev

# Build for production
build:
	@echo "Building for production..."
	@cd app && pnpm build
	@echo "✅ Build complete!"

# Start production server
start:
	@echo "Starting production server..."
	@cd app && pnpm start

# Run demo mode
demo:
	@echo "Starting demo mode..."
	@cd app && pnpm dev

# Clean build artifacts
clean:
	@echo "Cleaning build artifacts..."
	@cd app && rm -rf .next node_modules
	@rm -rf workspace/* data/runs/*
	@echo "✅ Clean complete!"

# Run security scans
scan:semgrep:
	@echo "Running Semgrep security scan..."
	@semgrep --config=auto .

scan:secrets:
	@echo "Running TruffleHog secrets scan..."
	@trufflehog filesystem . --json

scan:node:
	@echo "Running npm audit..."
	@cd app && npm audit

scan:python:
	@echo "Running pip-audit..."
	@python3 -m venv .venv
	@source .venv/bin/activate && pip install -U pip pip-audit
	@source .venv/bin/activate && pip-audit

# Help
help:
	@echo "CodeAtlas Makefile Commands:"
	@echo "  setup        - Setup development environment"
	@echo "  dev          - Start development server"
	@echo "  build        - Build for production"
	@echo "  start        - Start production server"
	@echo "  demo         - Run demo mode"
	@echo "  clean        - Clean build artifacts"
	@echo "  scan:semgrep - Run Semgrep security scan"
	@echo "  scan:secrets - Run TruffleHog secrets scan"
	@echo "  scan:node    - Run npm audit"
	@echo "  scan:python  - Run pip-audit"
	@echo "  help         - Show this help message"
