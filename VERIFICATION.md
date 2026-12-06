# Fedora foundation verification — 2026-12-06

F00 checks were performed on the local project at `/home/zikom/casatransit-project/casatransit`, using one Codex agent. This verifies the starter, not transport features or scientific results.

## Tested environment and changes

- Oracle JDK 25.0.3 compiled the backend with Java release 21. Execution on a Java 21 VM was not separately tested.
- Node 24.19.0 / npm 11.17.0; the existing lock resolves Angular core 21.2.27, Angular build 21.2.32 and TypeScript 5.9.3. Added `frontend/.nvmrc` for the tested Node version.
- Python 3.13.17 was installed in isolated temporary tooling, with an ignored engine virtual environment. Added `engine/.python-version` and the resolved 21-package `engine/requirements-test.lock`. This is a foundation test lock, not the scientific model runtime.
- Added official Maven wrapper 3.3.4, pinned to Maven 3.9.11, because no global Maven was available. The wrapper download/build was exercised with isolated caches under `/tmp`.
- Docker Engine 29.6.1 / Compose 5.2.0. Pinned the downloaded PostgreSQL 17 and MongoDB 8.0 images by repository digest in Compose. Local random passwords are in ignored `infra/.env`, mode 0600; no credential values are recorded here.
- Initialized local Git on `main`; no remote configured. README now uses the wrapper, clean npm install and pinned Python test environment.

## Results

| Check | Evidence / result |
| --- | --- |
| Frontend clean install | `npm ci --cache /tmp/casatransit-npm-cache --no-audit --no-fund`: passed, 402 packages. npm reported pending dependency install-script approvals; the build succeeded without changing those permissions. |
| Frontend production build | `npm run build`: passed; output in ignored `frontend/dist/casatransit`. |
| Backend compile/module boundary test | Maven `test`, then generated-wrapper `package`: passed; 1 test, 0 failures/errors/skips. Boot 3.5.16 / Modulith 1.4.14 resolved successfully. |
| Python health test | `uv pip sync --python .venv/bin/python requirements-test.lock`, then `.venv/bin/python -m pytest -q`: 1 passed. One Starlette/AnyIO deprecation warning remains. A sandboxed test invocation stalled; the same test passed outside the restrictive sandbox. |
| Isolated databases | Compose app containers healthy on loopback PostgreSQL 55432 and MongoDB 37017; application volumes belong to `casatransit-dev`. |
| Flyway startup migration | Backend startup succeeded against the empty app database. SQL read confirmed migration version 1 successful and all 11 module namespaces present. A second startup against the pinned images reported no migration necessary and returned health UP. This creates namespaces only, not business tables. |
| Backend runtime | `GET http://127.0.0.1:8080/actuator/health` returned 200 with `status=UP`. |
| Engine runtime | `GET http://127.0.0.1:8000/health` returned no computational capabilities, models not loaded, simulation not ready. `/docs` returned 404. |
| Frontend/proxy smoke check | Angular served `/` on 4200 and proxied `/actuator/health` to the backend, returning `UP`. Direct and proxied staff requests remained denied (401/403). This was an HTTP smoke check, not a browser interaction or visual review. |
| Research isolation | Existing `bus-mongo` container remained running on loopback 27017. Its database was not accessed, imported, modified or reset. |
| JSON syntax | All four JSON contract/schema/example files parsed. Full OpenAPI/JCS/semantic validation was not run in F00. |

The three application processes launched for smoke testing were stopped afterward. App database containers remain available with persistent volumes. Temporary tooling/caches and smoke logs are under `/tmp`; after cleanup or reboot, recreate the engine environment using the README rather than relying on the temporary Python executable. No system runtime was replaced.

## Remaining implementation and verification

No staff login, GTFS import, line catalogue/detail, SUMO execution, XGBoost inference or observed analytics exists yet. F01 needs concrete visual review; F02 needs actual feed/archive/model locations and qualification. Model compatibility, scientific parity, WebSocket behavior, recovery, permissions beyond the starter deny policy and end-to-end operator behavior remain future-ticket checks. No production deployment or readiness is claimed.

## Original packaging report (historical)

The statements below describe the cloud package before these Fedora checks, not the current local verification status.

- Python health test: **1 passed** (installed FastAPI 0.128.2, Uvicorn 0.48.0; Python 3.13.5). Confirms that health does not advertise unimplemented simulation/model capability and those endpoints are absent.
- All included JSON/YAML files and Maven XML parse. Both contract JSON Schema examples pass Draft 2020-12 structural checks. Operation inventory: {'application.openapi.yaml': 19, 'ingestion.openapi.yaml': 5, 'engine.openapi.yaml': 9}. Full OpenAPI validation, JCS checks and semantic behavior not verified.
- All copied Markdown documents byte-identical to source files at packaging time. No notebook or research database dump copied.
- Java 21 and Node 22.16 are present in the authoring environment. Maven and Docker are not installed; npm dependencies were not installed. Maven dependency resolution, Java compilation and tests, Angular build/runtime, actual Flyway migration, database health, Docker image pulls and local integration are **not tested**. No actual project deployment or new MongoDB access occurred.
- The selection of Boot 3.5.16/Modulith 1.4.14 follows the documented 3.5/1.4 compatibility family; exact artifacts and dependencies need resolution on target. Angular 21 supports Node 22.12+ and TS 5.9; commit the generated package lock after successful local install. Compose images have major/minor tags, not verified digests.
- This is a scaffold with local-only health interfaces, no scientific or business endpoints. Existing scientific scripts and artifacts remain separate. Security policy beyond deny-by-default and health is not implemented. Initial Mongo credentials are dev-only and should be replaced by a scoped account before feature integration.
