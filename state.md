# CasaTransit state

Start here before implementation. Read [implementation-plan.md](implementation-plan.md) and the selected ticket’s source files.

## Baseline

- **Working project:** `/home/zikom/casatransit-project/casatransit` on Fedora. Local Git initialized on `main`, no remote. F00 builds/startup checks passed; see `VERIFICATION.md`. Research inputs remain unqualified.
- **Reference starter:** `casatransit-project.zip`. Local changes add a Maven wrapper, runtime version files, Python test lock and pinned database images; the frontend is still the neutral technical shell.
- **Current phase:** Foundation. F00 verified; visual reference work and input qualification are next. Read the selected ticket and its dependencies rather than reloading the full chat history each session.

## Agreed decisions

- Use one agent by default to limit token overhead. Keep handoffs in this ledger; do not delegate unless the user explicitly requests it.
- First user is the operator. Build Lignes and Fiche de ligne as product screens.
- Catalog covers all bus lines in the verified imported Casablanca feed. The current SUMO pilot uses L033, L082 and L139. Confirm exact pattern coverage from the artifacts.
- Line detail shows direction and variant, ordered stops, timeline, average between stops, average to the terminus and whole-trip average.
- Start SUMO outside the app. Operators can see live simulated buses and inspect supported details. Live simulation and archive replay use separate context and clocks.
- External startup will use a local authenticated command through Spring's existing run-start API and private engine contract. Spring owns run/attempt identity and lifecycle; browser start controls are deferred. This refines the earlier external-start wording without adopting unidentified running processes.
- Use qualified model arrival, matching scheduled fallback, then **Estimation indisponible**. Always show source.
- Use existing phase specs and the open-source reference index. Keep the previous prototype as interaction history. Approve and index visual references before frontend implementation.
- Reuse libraries and small attributed examples where they fit. The ticket-level adoption table in `implementation-plan.md` assigns frontend/backend utilities from awesome-transit and the framework handoff; verify license and runtime compatibility before installing or copying code.
- Schedule import and historical stop-event import are explicit prerequisites. Live integration can proceed independently of missing historical averages. Terminal ETA, prediction evaluation, stringlines and headway investigation are retained as L01–L04 after the first next-stop workflow.

## Ticket ledger

| Ticket | Status | Owner | Evidence or blocker |
| --- | --- | --- | --- |
| F00 | Done | Codex single-agent / 2026-12-06 | Clean npm install/build, wrapper package/module test, locked Python health test, app database health/Flyway migration and frontend proxy smoke checks passed. See VERIFICATION.md. |
| F01 | Ready | Unassigned | F00 passed. Prepare concrete first-flow references/design for user review; approval remains pending. |
| F02 | Ready | Unassigned | F00 passed. Locate and qualify feed/archive/SUMO/model inputs independently; no source input qualified yet. |
| F03 | Ready | Unassigned | F00 backend/frontend and app PostgreSQL checks passed; minimum staff access remains unimplemented. |
| N01 | Blocked | Unassigned | F00, F03 and verified feed from F02. |
| N02 | Blocked | Unassigned | F01 and N01. |
| S00 | Blocked | Unassigned | N01 and qualified feed from F02; calendar/trip/stop-time import. |
| N03 | Blocked | Unassigned | N01 and S00. |
| N04 | Blocked | Unassigned | N02, N03 and F01. |
| H00 | Blocked | Unassigned | N01, S00 and qualified archived stop events from F02; historical import. |
| T01 | Blocked | Unassigned | N03 and H00. |
| T02 | Blocked | Unassigned | N04, T01 and F01. |
| O00 | Blocked | Unassigned | F03, N01, S00 and qualified SUMO inputs from F02; fixed pilot and launch contract. |
| O01 | Blocked | Unassigned | O00 and verified SUMO inputs from F02. |
| O02 | Blocked | Unassigned | O01 and N03. |
| O03 | Blocked | Unassigned | N04, O02 and F01. |
| O04 | Blocked | Unassigned | O01; finalization and restart/failure recovery. |
| P01 | Blocked | Unassigned | O02 and verified model and observations from F02. |
| P02 | Blocked | Unassigned | O03, P01 and F01. |
| L01 | Deferred | Unassigned | P02 and qualified terminal-model evidence; terminal ETA. |
| L02 | Deferred | Unassigned | P01 and matched observed stop events from H00 or finalized O04; forecast evaluation. |
| L03 | Deferred | Unassigned | N04 and H00 or finalized O04; scheduled/observed stringline. |
| L04 | Deferred | Unassigned | O02 and qualified common-stop evidence; headway investigation. |

The first-release gate additionally requires N04, T02, O03, O04 and P02 plus the integrated checks in the plan. Deferred tickets retain agreed broader scope; they are not completed or cancelled.

## Session handoff

1. Claim one ready ticket by setting status to **In progress** and adding a session label. Recheck its blockers and read the named specs before edits.
2. Finish by recording the changed paths or commit, commands and results, remaining gaps, and the next ready ticket. Set **Done** only when acceptance checks pass. Use **Blocked** with a reason if you cannot proceed.
3. Keep one concise log entry per ticket handoff. Check the ledger before starting another session on the same files. Keep credentials and connection strings outside this file.

| Date | Ticket | Result | Next action |
| --- | --- | --- | --- |
| 2026-12-06 | Planning | Operator scope, timing definitions, phases and acceptance criteria recorded. No application changes in this planning turn. | Run F00 on the actual checkout. |
| 2026-12-06 | Handoff import | Imported the supplied plan and ledger into the Fedora project and added the AGENTS.md entry point. Confirmed the project root is accessible; no Git repository is initialized here. Builds and services have not been checked in this session. F00 remains ready. | Run F00 on the actual checkout. |
| 2026-12-06 | Plan review | Added F03/S00/H00/O00/O04 prerequisites, explicit module ownership, adoption table, stronger reliability/parity and integrated acceptance, and L01–L04 follow-ons. Checked upstream catalogue and selected tool docs; no packages installed, application code changed or runtime checks run. | Run F00, then qualify each input independently and claim the next ready ticket. |
| 2026-12-06 | F00 | Passed clean Angular build, Maven wrapper/package and module test, pinned Python health test, isolated app database health, Flyway V1 and runtime/proxy smoke checks. Added wrapper/version/lock files, pinned Compose images and updated README/VERIFICATION. Git initialized locally; app test processes stopped, app databases retained. Research MongoDB untouched. | F01 visual references, F02 input qualification or F03 minimum access can begin; select one ticket. |
