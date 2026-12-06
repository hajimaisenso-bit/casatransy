# CasaTransit — foundation v0.1

**Not the finished application.** This starter is for local development, not production. It contains the design baseline, 33-operation core API contracts and minimal build manifests. The Angular screen is a health check only, not a new design prototype. Python health reports no available computational capability. No staff authentication, GTFS import, SUMO run, prediction, CP-SAT or telemetry implementation exists yet. Do not send physical commands or expose this package to the internet.

## 1. Prerequisites on Fedora

JDK 21 or a compatible newer JDK (the build targets Java 21), Node 22.12+ or Node 24, npm, Python 3.13 for the health skeleton, Git, Docker Engine and Compose plugin. The local foundation was checked with JDK 25, Node 24.19.0 and Python 3.13.17; frontend `.nvmrc` and engine `.python-version` record the tested versions. Maven 3.9.11 is supplied through `backend/mvnw` (Windows: `mvnw.cmd`), so a global Maven installation is optional. First use needs network access to download Maven/dependencies. Verify `java -version`, `node -v`, `npm -v` and `docker compose version`. Python scientific runtime must match actual 73A/B artifact manifests, separately from this health skeleton. No credentials or notebook copied.

## 2. Initialize databases (isolated local development only)

From the extracted repository root:

```bash
cp infra/.env.example infra/.env
# edit infra/.env and replace both passwords with different random URL-safe strings
chmod 600 infra/.env
docker compose --env-file infra/.env -f infra/compose.yaml up -d --wait
```

This creates NEW application volumes and binds databases only on 127.0.0.1 (55432, 37017). Do not point any write operation to the existing research MongoDB. Never run `down -v` if you need the application data. The example Mongo root account is only for local foundation checks; provision an app-scoped account before feature integration.

## 3. Start each component in separate terminals

Backend (from repository root):

```bash
set -a; source infra/.env; set +a
export APP_JDBC_URL="jdbc:postgresql://127.0.0.1:55432/$POSTGRES_DB"
export APP_JDBC_USER="$POSTGRES_USER" APP_JDBC_PASSWORD="$POSTGRES_PASSWORD"
export APP_MONGO_URI="mongodb://$MONGO_INITDB_ROOT_USERNAME:$MONGO_INITDB_ROOT_PASSWORD@127.0.0.1:37017/casatransit_app?authSource=admin"
cd backend
./mvnw test
./mvnw spring-boot:run
```

Check `curl http://127.0.0.1:8080/actuator/health`. Only health is permitted, all other requests denied; initial Flyway migration creates namespaces only. Empty module placeholders have no business behavior. No ORM creates tables automatically.

Engine (new terminal, from repository root):

```bash
cd engine
# With uv installed, this selects/downloads the pinned foundation Python.
uv venv --python 3.13.17 .venv
source .venv/bin/activate
uv pip sync requirements-test.lock
python -m pytest -q
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Check `curl http://127.0.0.1:8000/health`. This private loopback health endpoint is not a readiness claim for SUMO/model/solver. Implement authenticated internal endpoints in the relevant slices.

Angular (new terminal, from repository root):

```bash
cd frontend
npm ci
npm run build
npm start
```

Open http://127.0.0.1:4200 and click the backend check. `package-lock.json` pins the clean frontend install; `engine/requirements-test.lock` pins the tested Python health/test environment. Keep `requirements.txt` and `requirements-test.txt` as the dependency inputs; regenerate the lock deliberately when those inputs change. Install MapLibre, ECharts, selected Turf utilities, CDK/Tailwind/Lucide in their first actual feature spikes; do not indiscriminately install all references. Keep UI styling open for review.

## 4. Version control

The local Git repository is initialized on `main`. Review changes and ignored secrets before making a local checkpoint:

```bash
git add .
git commit -m "Initialize CasaTransit foundation and design baseline"
```

Do not commit secrets, research dumps, venvs, model binaries or generated build directories. No external GitHub repository is created by this package.

## 5. Implementation order

Read `state.md` first, then the next ready ticket in `implementation-plan.md` and its named specs. The implementation handoff contains library adoption, review actions and animation design. Build the operator's Lignes workflow with minimum authorization, validated network/schedule import and verified pilot observations. Do not implement all 64 proposed tables on day one. Use the supplied API specs as proposals; resolve their coverage and review actions before implementation. Original notebook and archive scripts remain separate. Copy only verified artifacts through a read-only importer; never run destructive research cleanup.

## 6. Verification status

See VERIFICATION.md for the local foundation results and remaining gaps. Successful foundation checks do not establish GTFS import, model readiness or a finished application.

## First frontend milestone

The Angular entry point is the technical shell. See [DESIGN.md](DESIGN.md) for the replacement UI direction and [the Lignes milestone](docs/transport-lignes-milestone-v0.1.md) for the implementation sequence. The latter records the earlier fixture demo as design history.

Project-scoped Codex skills are bundled in `.agents/skills/` with their upstream licenses.

| Skill | Source revision |
| --- | --- |
| Caveman | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman/tree/c1b12c1771c2314a7f2ea0ec7d503f50e323f6c4) |
| Ponytail | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail/tree/ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10) |
| Impeccable | [pbakaus/impeccable](https://github.com/pbakaus/impeccable/tree/2c8eadfe116fd49e53ac8bc7e0b90495758335e5) |
