# Changelog

All notable changes are listed here, one section per release. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Versioning
Q-Scope uses [Semantic Versioning](https://semver.org/) with a short label. While the major version
is `0`, the API and data model may still change between minor versions.

- A release is a tag on `main` named `v<major>.<minor>.<patch>-<label>`, for example `v0.3.1-foundations`.
- Each release is built on a branch `release/v<major>.<minor>.<patch>-<label>` and merged into `main` first
  (see [docs/git_workflow.md](docs/git_workflow.md)).
- Pushing the tag builds and publishes the backend container image to `ghcr.io/<organization>/q-scope-backend`,
  tagged with the version tag and the commit.
- Update this file in the release branch before the release pull request.

## [0.5.0] — v0.5.0-self-hosting — 2026-12-31
### Added
- Self-hosting: a production frontend image (Caddy serving the built app, proxying `/api`, security headers, automatic HTTPS) and `infrastructure/compose.production.yaml` where only the web service is reachable.
- `scripts/backup.sh` and `scripts/restore.sh` (database and uploaded files; a restore refuses to overwrite data without `--force`), and `make backup`, `make restore`, `make selfhost-smoke`.
- `docs/self_hosting.md`, `SPONSORS.md`, and a CI job that builds the production stack, imports a file, backs up, wipes and restores, then compares counts.
- The release workflow publishes `q-scope-frontend` as well as `q-scope-backend` (linux/amd64 and linux/arm64) and attaches a self-hosting bundle to a draft GitHub Release.
### Changed
- The API trusts `X-Forwarded-For` in the production stack only, so throttling and the audit log record the real client address.
- Architecture decision records 0001 to 0007 are marked Accepted.
### Removed
- The contributor licence agreement (the developer certificate of origin sign-off stays) and all mentions of a separate commercial edition. Q-Scope is one open-source project.

## [0.4.0] — v0.4.0-frontend-explorer — 2026-12-31
### Added
- Web interface: sign in (with clear messages for a wrong password, throttling and an ended session), a datasets list, creating a dataset, and uploading a CSV file with a column-mapping step that suggests the mapping.
- Import progress: the dataset page follows the import job, then shows the counts and a paged table of rejected rows with the reason for each.
- Graph explorer: choose an account and see its neighbourhood up to three steps away, centre on another account, inspect sent and received transactions, pin accounts, three layouts (Natural, Ring, Over time) and a table view of the same data.
- Timeline: activity bars placed by time, a draggable time window shared by all graph screens, a replay with running totals, and totals shown per currency, never added across currencies.
- Paths and reachability: paths between two accounts and the accounts money could have reached, with the time rules in plain words and a "How was this computed?" note on each answer.
- API: `GET /datasets/{dataset_id}/jobs` lists a dataset's import jobs, newest first.
- A browser test of the whole path (sign in, import, explore, find a path), run with `make e2e` and in the `e2e` CI job.
- ADR-0012: the graph explorer draws with Cytoscape.js behind one wrapper component.

### Changed
- The backend container image is built on Python 3.13, the version the project requires, and Dependabot no longer proposes other Python versions for it.
- TypeScript stays on the 5.9 line until the API type generator and the linter support 6 and 7; Dependabot ignores TypeScript major versions.
- GitHub Actions use `actions/checkout` v7 (Node 24).
- The repository moved to the `UTSAVS26` account; links, the conduct reporting route and the copyright holder were updated.

### Fixed
- The test for the job list order no longer depends on database timing.

## [0.3.1] — v0.3.1-foundations — 2026-12-01
### Added
- Apache-2.0 licence, `NOTICE`, `CONTRIBUTING.md` (DCO sign-off and a one-time CLA), `SECURITY.md` and a code of conduct.
- Required `dco` check on pull requests; weekly Dependabot updates; code owners; issue and pull request templates.
- Automatic review request, area labels and a mention for the admins named in `.github/CODEOWNERS` on new pull requests.
- Release pipeline: pushing a version tag on `main` publishes the backend image for `linux/amd64` and `linux/arm64`.
- This changelog.

### Changed
- Work now flows through release branches into `main` (`docs/git_workflow.md`).
- CI runs on pull requests and pushes for `main` and `release/**`, with read-only permissions; third-party actions are pinned to commit IDs.

### Removed
- The roadmap and open-questions notes; references to them were rewritten as plain text.

## [0.3.0] — v0.3.0-m3-graph-engine
### Added
- Pure temporal multigraph engine with time windows, summary, neighbourhood, reachability, paths and activity buckets, checked against brute-force searches.
- Graph read endpoints (list, summary, nodes, edges, subgraph) and temporal endpoints (temporal view, reachability, paths).
- Bounded in-memory analysis: requests over the configured transaction limit are refused with advice to narrow the window.

## [0.2.0] — v0.2.0-m2-ingestion
### Added
- Database schema and migrations, append-only audit log, authentication with roles, datasets and secure upload.
- Row validation, import jobs and a background worker with exact decimal amounts.

## [0.1.0] — v0.1.0-m1-foundation
### Added
- Backend and frontend foundations, Docker Compose setup and continuous integration.

## [0.0.1] — v0.0.1-m0-design
### Added
- Design documents, architecture decisions and the API contract.
