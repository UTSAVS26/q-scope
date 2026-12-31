# Q-Scope

Temporal financial network analysis and evidence-exploration platform. Research objective: investigate whether quantum optimization can improve budget-constrained, diversity-aware evidence-subgraph selection in temporal transaction networks.

**Status:** the backend (authentication, import, temporal multigraph engine and graph APIs) and the web interface (sign in, import, graph explorer, timeline and path search) are built. Production packaging for self-hosting (images, a production compose file, backups) is included; see [docs/self_hosting.md](docs/self_hosting.md). No quantum or optimization code exists yet; the classical foundation is built first. Licensed under the [Apache License 2.0](LICENSE).

| Document | Purpose |
|---|---|
| [docs/architecture.md](docs/architecture.md) | System structure and module boundaries |
| [docs/adr/](docs/adr/) | Architecture decision records |
| [docs/api/](docs/api/README.md) | API contract: edit `docs/api/src/` (the only committed copy) |
| [docs/data_model.md](docs/data_model.md) | Database schema and invariants |
| [docs/self_hosting.md](docs/self_hosting.md) | Run it on your own machine: install, upgrade, back up, restore |
| [docs/security.md](docs/security.md) | Threat model, roles, upload rules |
| [docs/conventions.md](docs/conventions.md) | Naming, style, testing, definition of done |
| [docs/git_workflow.md](docs/git_workflow.md) | Exact git commands for each phase |
| [research/](research/) | Mathematical models tied to code identifiers |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute: sign-off, branches, checks |
| [SECURITY.md](SECURITY.md) | How to report a vulnerability privately |
| [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Community standards |

## Quick start with make

```bash
make setup    # creates .env with generated secrets (never overwrites)
make up       # build and start everything
make open     # print the local URLs
make create-admin EMAIL=you@example.com   # create your first admin (asks for a password)
make check    # lint + tests + frontend build
make smoke    # end-to-end check of the running stack (set SMOKE_EMAIL and SMOKE_PASSWORD first)
make e2e      # browser test of the running stack: sign in, import, explore, find a path
make help     # all commands
```

## Run locally (without make)

```bash
cp .env.example .env            # then edit if a host port is already in use
docker compose -f infrastructure/compose.yaml --env-file .env up --build
```
- Frontend: http://localhost:5173 (proxies `/api` to the backend)
- Backend API: http://localhost:8000/api/v1/health (host port set by `QSCOPE_BACKEND_HOST_PORT`)
- Interactive API docs (development): http://localhost:8000/docs

## Run the checks

```bash
cd backend  && uv sync && uv run ruff check . && uv run mypy && uv run lint-imports && uv run pytest
cd frontend && npm ci && npm run lint && npm run typecheck && npm test && npm run build
```
Backend integration tests need PostgreSQL (the compose `database` service on `localhost:5432`).
After editing `docs/api/src/`, run `make types` (frontend API types are generated, not committed).

Data policy: synthetic or explicitly authorised data only.

## Support the project
Q-Scope is free software and stays free. If it helps your work you can sponsor its development; see [SPONSORS.md](SPONSORS.md). Sponsorship buys maintainer time, not features or support commitments.

## Licence
Copyright 2026 Utsav Singhal. Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
