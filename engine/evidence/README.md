# Evidence

## F02 execution plan

Goal: identify which real inputs can support catalogue import, observed travel durations, live SUMO and qualified predictions. Qualify each independently; a missing model must not block a usable network feed. One agent, read-only source inspection, no research script execution or model retraining.

### Known candidates (located, not qualified)

- `/home/zikom/Downloads/mdb-3463-202608172132.zip` and `mdb-3463-202608172132(1).zip`: duplicate bytes confirmed below. Metadata identifies Alsa, publisher SpaghettDev, version 1.0, timezone Africa/Casablanca and service dates 2026-05-08 through 2026-06-29. The ZIP **contains `shapes.txt`**; the initial preliminary listing filtered it out incorrectly. Download/archive naming does not establish service validity or usage rights.
- `/home/zikom/Downloads/Cell_73A_Verified_Model_Service.py` and `Cell_73B_Live_Advisory_Integration.py`: source scripts are present and reference archive hashes. They are not themselves proof the model/SUMO bundles are available. Inspect code statically and redact any secrets; do not run whole Colab packaging scripts.
- `/home/zikom/Downloads/Cell_72A_Consolidated_Evaluation.py`, `Cell_72B_Architecture_Service_Audit.py`, `Cell_72C_Service_Allocation_Feasibility.py`, and the two `Cell_72D_Live_Service_Expansion*.py` files: inspect only the portions needed to resolve input provenance and manifests.
- `/home/zikom/Downloads/bus_pilot_results.zip` and extracted `bus_pilot_results/`: contains normal/incident/peak telemetry, stop-event CSVs and `corridor.net.xml`. Establish whether this is an earlier synthetic corridor experiment before linking it to the Casablanca 73B pilot. Similar filenames alone are insufficient.

### Execution order and outputs

1. **Inventory local candidates.** Record absolute source path, byte size, SHA-256, ZIP integrity/member list, available tables/columns and provenance. Enforce bounded safe archive handling before any extraction. Write a redacted, concise qualification report under `engine/evidence/`; leave source bytes untouched and large artifacts out of Git.
2. **Qualify the network feed.** Establish source URL/usage conditions, actual bus-route/stop/trip/pattern counts, calendars, missing stop times, repeated occurrences and geometry availability. Use the pinned local MobilityData validator selected/tested for Java compatibility. Keep conformance findings separate from service-date validity and SUMO executability. An expired but structurally valid source can support explicitly historical browsing, not today's service. If provenance/rights or needed coverage are unresolved, investigate the published source before importing or redistributing it.
3. **Find the verified research bundles.** Follow archive identifiers from functional specification section 13.2 and static 73A/73B references. Prefer existing local exports; if bundles exist only in the research MongoDB, use explicitly read-only access/export into ignored application staging. No database resets, cleanup cells or writes to the source. Verify archive SHA, member checksums and manifests before trusting contents. Missing access/bytes remain a named blocker; do not substitute the older results bundle.
4. **Check mappings and clocks.** Compare the exact pilot network/plan, patterns, stop occurrences, trips, vehicle rotations, capacities, seed, horizon and model schema with archive observations. Preserve the pilot revision separately from a newer feed. Document each supported join and unsupported reason; do not join by public line number alone. Confirm coordinate conversion/projection and retain unknown wall/availability clocks as unknown.
5. **Qualify each capability.** For historical timing, verify matched arrival/departure endpoints and counts. For SUMO, establish the runner/input/runtime manifest and executable coverage. For XGBoost, locate frozen next-stop/terminal models, ordered feature schemas and parity fixtures; actual inference parity remains P01 work. Distinguish a present file, validated input and successfully executed integration.
6. **Record handoff.** Update this evidence report and `state.md` with independently qualified network/history/SUMO/model inputs, exact blockers and the tickets each can unblock. F02 does not import business records, launch a simulation, install every catalogue tool or claim 73C is validated.

### Acceptance

Every located candidate has an integrity/provenance outcome and every missing required input has an explicit blocker. Catalogue coverage, scheduled service, geometry, observed pilot coverage and prediction eligibility are reported separately. The eight configured/six served pilot-pattern claim is checked against actual artifacts before reuse. No source credentials, raw database exports or model binaries enter Git. N01 still requires F03; qualified feed data alone does not imply its application endpoint is implemented.

## F02 discovery results — 2026-12-06

### Colab research storage recovered

The user confirmed the existing `bus-mongo` service was storage for the earlier Colab training/simulation work. Reviewed the supplied `/home/zikom/Downloads/CASATRANSIT_MONGODB_HANDOFF.md` and `inspect_research_mongodb.py` before executing the helper. Its database operations are reads; optional downloads write only local files. Used an isolated temporary PyMongo environment, not the application/scientific dependency lock.

- Connected locally to `casablanca_bus`; replica set `rs0` reported PRIMARY. Inventoried 18 collections, including 38 control-artifact registry entries/files. All 11 helper priority IDs had matching GridFS metadata. Metadata presence alone is not validation.
- No registry entry with `kind=cell73c_dashboard_replay` was found. This bounded lookup does not prove no replay-related work exists elsewhere.
- Downloaded the five ZIPs below to ignored `engine/artifacts/research-source/`; each passed the helper's size/path/duplicate/CRC checks and full expected SHA-256. No MongoDB data, indexes or configuration were changed. No notebook, simulation or model service was executed.

| Staged artifact | SHA-256 |
| --- | --- |
| `pilot-0d0238338b170003.zip` | `0d0238338b170003121dbd769a22a99f7b8059e0e5cfe2b8aee5a233e1335d3e` |
| `observer-ca816d0d080fbdc6.zip` | `ca816d0d080fbdc6d339ddde57df22a481ed323994f4d37a96e77792ab4061a1` |
| `models-79339fb5b7c2d58b.zip` | `79339fb5b7c2d58bdc76d343f4e875fe0221033f27f90f760c0cafac78d1883d` |
| `73A-046ad8b86640ac38.zip` | `046ad8b86640ac38300abfd9fd0f85b392a9d373a26c31a0d4b1546ea7196ac2` |
| `73B-8e9caa1c9980075b.zip` | `8e9caa1c9980075bad4a37d73da39cb186616d11ce16a1c6cf836627cc631023` |

Also recovered `roads_targeted.net.xml` from the `roads` bucket using the exact `road_paths` key from the handoff, streaming/decompressing within a 256 MiB bound. Uncompressed size is 105,483,757 bytes; SHA-256 is `2cbd6c69e30e4a4f58691f910b686970ac734f5f54c0dec86d5fe02a0e6fc338`. It is the pilot road network, not proof of city-wide simulation coverage.

73A's 16 listed manifest members and the pilot's 25 listed members match their internal SHA-256 records. The 73A bundle contains both frozen model files, ordered feature schemas, service source, self-test and the archived report. Archived requirements pin XGBoost 3.4.1, FastAPI 0.128.2, Pydantic 2.13.5 and httpx 0.28.1; NumPy/Uvicorn are unpinned. Do not substitute the F00 health environment for model-runtime qualification. Archived inference parity is reported; it has not been rerun here.

Parsed 73B evidence confirms 55 trip metadata entries, 52 observed bus identities, six served patterns, 21,213 telemetry rows with finite in-range WGS84 coordinates, 1,326 stop-event rows and 1,326 passenger-service rows. The 2,444 journal rows contain 2,430 accepted and 14 guard-rejected requests. The passenger ledger contains 9,658 synthetic passengers: 9,134 completed and 524 waiting. These match the archived report, whose validation/parity flags are true. Its `run/validation.json` also has `ml_ready=false`; do not hide that flag or equate simulation validation with general model readiness.

Served patterns: L033 p0/p1 (11 trips each), L082 p2/p3 (10 each), L139 p4 (7) and p7 (6). The six-key pilot `multi_routes.json` agrees. Full eight-pattern/source-feed assessment remains pending. Telemetry clocks span 5–5,525 seconds, while the archived validation horizon is 10,800 seconds; do not extrapolate vehicles beyond their actual observations. Source-ID links in the 73B report match the recovered pilot, observer and 73A IDs.

The original cleaned feed hash recorded by the pilot is `27a8b3c7d21229fefe326ba219fdcf77dfbc699fdc5229179ea6f18312ec8c47`. It differs from the public feed below. Inspected member lists in the eight project ZIPs and four relevant stored project TAR archives; the expected cleaned GTFS was not found there. Source bytes/mapping still need recovery or an explicitly verified reconstruction from preserved inputs. Do not silently substitute the public revision.

### Casablanca feed search and exporter assessment

Checked the [Mobility Database bus entry](https://mobilitydatabase.org/feeds/gtfs/mdb-3463), [producer repository](https://github.com/SpaghettDev/CasaTransport-GTFS), web search and Morocco feed listings. No newer ready-made CasaBus bus schedule was found in the checked sources. Mobility Database still lists the August 17 mirror with service ending June 29, 2026. A newer download, validation or correction timestamp is not a newer service calendar. The separate tramway/busway feed is not a replacement for the CasaBus bus catalogue.

The two local ZIPs have SHA-256 `96a2395900d6fabdf47ed2a85b9db4e4a938034abfac97a5ba4be3c5ab6174b0`. Actual parsed contents: 62 route rows, 1,855 stop rows, 36,766 trip rows and 45,276 shape points. The local Git blob hash `49faf6dc915b3cf9573ded1e9ce8b96095a75444` matches `gtfs-bus/gtfs-bus.zip` in the producer's tree at commit `552162fc326957dad6eed2d127ad291448cec57c`, confirming the repository currently publishes the same ZIP. Third-party displayed counts differ; use qualified source-table counts and keep platform-stop filtering explicit. Shape existence does not establish route alignment quality or SUMO reachability. Local full validator execution remains pending; the online entry reports a validation error.

The Apache-2.0 repository is a TypeScript/Deno exporter, not just a dataset. Static review of [CasaBusGTFS.ts](https://github.com/SpaghettDev/CasaTransport-GTFS/blob/master/src/CasaBusGTFS.ts) and [constants.ts](https://github.com/SpaghettDev/CasaTransport-GTFS/blob/master/src/constants.ts) identifies public operator endpoints. Bounded read-only probes returned:

- Bus-list query: HTTP 200, success, 57 entries. This single response is not a reconciled replacement for the 62-route source.
- Route 1 detail: HTTP 200, success, 16 stops.
- Route 1 first-stop timetable for **2026-12-06**: HTTP 200, success, 50 entries, including a trip identifier dated 20261025. This demonstrates available timetable information beyond June in a sample, not complete current-network coverage.
- Static `stops.json`: HTTP 200, octet-stream, no content encoding; strict UTF-8 decoding fails. Diagnostic decoding with replacement parses 3,879 entries with 51 replacement characters. No repaired text was accepted as source data; resolve/report source encoding before export.

**Recommendation:** evaluate a bounded offline refresh utility using the exporter's endpoint knowledge, retaining source responses and explicit provenance. Its calendar perimeter is inferred from route 1 and applied to all three calendar groups; that assumption must be checked across routes. Its service-boundary loops need explicit bounds/timeouts. Do not run `deno --allow-all` blindly, edit the old feed's expiry dates, or put direct public-source polling in the Angular application. Validate any regenerated feed and compare IDs, route coverage, shapes, calendars and stop-time chronology before adoption. Repository code licensing is not proof of upstream data usage rights.

### Remaining F02 gates

Recover the exact cleaned source feed/pattern mapping, run local canonical validation on the chosen full feed, verify source-data usage conditions, reconcile eight configured versus six served patterns, and qualify scientific runtime/model inputs. New feed generation is an investigated option, not an implemented importer. The original live-simulation-first operator plan remains in force; replay-first suggestions in the supplied historical handoff are reference material, not a change of agreed scope.

### Local canonical GTFS validation — 2026-12-06

Ran MobilityData GTFS Validator **9.0.1** on the unchanged local public feed, with country MA and reference date 2026-12-06. Downloaded the CLI from its official GitHub release; its publisher SHA-256 digest matched `59616efa88ea0abe83feb00bc961f925e7ac6ea5629bf5e0ca8a1cc6cc4e2ccb`. The input remains SHA-256 `96a2395900d6fabdf47ed2a85b9db4e4a938034abfac97a5ba4be3c5ab6174b0`.

Command: `java -Xmx1g -jar /tmp/casatransit-tools/gtfs-validator-9.0.1-cli.jar -i /home/zikom/Downloads/mdb-3463-202608172132.zip -o engine/artifacts/gtfs-validation -c MA -d 2026-12-06` (bounded to 120 seconds).

Reports are retained under ignored `engine/artifacts/gtfs-validation/`: `report.json`, `report.html`, and `system_errors.json`. Execution completed with no system-error notices. CLI exit 0 means validation ran, not that the feed passed.

- **Blocking error:** `stop_time_with_arrival_before_previous_departure_time`, **32,630 occurrences**. Expiry is not the only problem; historical service dates do not remove these chronological contradictions.
- Other notices include 5,194 unusable-trip warnings, 336 duplicate-trip warnings, 25,482 fast-travel-between-consecutive-stops warnings, 5,879 fast-travel-between-far-stops warnings, shape/stop ordering and distance warnings, expired calendars and inactive near-term service. Some diagnostic samples are capped at 1,000; use totalNotices for totals.
- **Verdict:** do not activate/freeze this feed or trust its timetable unchanged. Preserve its network records as source evidence, with geometry still subject to qualification. Recover the cleaned research feed or prepare a separately versioned, evidence-based corrected export, then validate it before N01/S00 acceptance. Never repair times or extend calendars by guessing.

This closes the local-validator subtask, not all of F02. No database, source feed, model or application behavior changed. F03 minimum staff access is independently ready while the valid-feed blocker is resolved.

## F01 handoff after initial qualification

Use the real feed's available labels and data limitations to prepare the operator catalogue, line detail and bus inspector design. The existing neutral shell is not a visual reference. Use Impeccable, current DESIGN.md and the selected transit workflow references; produce one concrete direction at desktop and narrow widths for user review. Clearly show source/service date, direction/pattern/trip selection, ordered stops, timing breakdown, map/geometry availability and bus/ETA availability. Choose attributed tiles before map implementation. Do not fabricate route geometry, average durations or active buses to fill missing data. Frontend implementation follows the relevant backend contract and F01 review.


## F02 historical feed filtering — 2026-12-06

`filter_gtfs.py` creates a separate derived feed and a per-trip exclusion manifest. It drops whole trips with contradictory stop-time chronology and removes a route only when no trips remain. It never invents times, changes calendars, or overwrites source/output files. Optional trip-referencing transfers/frequencies are refused until explicitly supported. Stops and shapes remain source evidence, not independently qualified geometry.

```bash
python engine/evidence/filter_gtfs.py /path/to/source.zip engine/artifacts/casablanca-historical-filtered-v1.zip --report engine/artifacts/casablanca-historical-filtered-v1.exclusions.json
```

Actual local output: `engine/artifacts/casablanca-historical-filtered-v1.zip`; provenance/exclusion JSON is beside it. Source hash remains `96a2395900d6fabdf47ed2a85b9db4e4a938034abfac97a5ba4be3c5ab6174b0`; derived SHA-256 is `dbe8bb4c8a7ed30a5cb270feb817fc7564ada205321dbe5fb246b61338a09124`. Of 36,766 trips, 10,618 are excluded and 26,148 retained. All 62 routes retain trips, so no entire route was removed merely because some of its trips were broken. The manifest records every excluded trip and source route.

Validator 9.0.1 rerun on the derived ZIP with MA and 2026-12-06: **zero ERROR notices and no system errors**. Reports are in ignored `engine/artifacts/gtfs-filtered-validation/`. This is a partial historical timetable, not a corrected current service feed. Warnings remain: 11,986 fast consecutive-stop travel notices, 5,194 unusable trips, 332 duplicate trips, shape/stop warnings, and expired service. Zero ERROR does not establish operational timing or geometry quality. Import must preserve partial/historical status, exclusion provenance and unavailable capabilities. Source terms, research revision mapping and SUMO/model compatibility remain unqualified; F02 is not complete.

Checks: `cd engine && .venv/bin/python -m pytest tests/test_filter_gtfs.py -q` — 2 passed. Covers chronological exclusion, valid after-midnight/repeated-stop retention, source preservation, overwrite refusal and unsupported trip-reference tables.

### Catalogue-specific follow-up

Rechecked the filtered archive against its recorded SHA-256. All 62 routes are standard bus routes for the same agency. The route IDs and public codes are unique and nonempty. Long names are present for every line, with one duplicated name across distinct routes. Retained trips per line range from 8 to 1,381. Use route IDs for identity and preserve both lines when the display name matches.

The [Mobility Database entry](https://mobilitydatabase.org/feeds/gtfs/mdb-3463) identifies the original ZIP as a community feed, lists the 62 routes and May 8 to June 29, 2026 service dates, and links to the [exporter repository](https://github.com/SpaghettDev/CasaTransport-GTFS). The listing provides no distinct data license. The repository declares Apache-2.0 and identifies upstream CasaBus endpoints as its source. Explicit upstream data terms remain unresolved. Continue development with the synthetic fixture and keep the Casablanca ZIP in evidence staging.


### Local catalogue adoption

The filtered feed has now been imported into the isolated application database for local historical browsing. Verified all 62 unique route IDs through the authenticated staff API after actual validator execution. This uses the supplied archive and the catalogue-specific checks above. Upstream reuse terms remain recorded for publication review. Earlier text treating unknown publication terms as a prerequisite for all local implementation was overly broad. Timetable, geometry and scientific qualification remain independent technical gates.


### Pilot stop-sequence check

`check_pilot_patterns.py` compared the archived run metadata with the filtered historical GTFS. All 55 archived trips matched by exact trip ID and ordered stop IDs. The six matches cover L033 p0/p1 (11 each), L082 p2/p3 (10 each), L139 p4 (7) and p7 (6). This establishes the stop-sequence join for observed trips only. O00 still needs the frozen launch inputs, timing and route-edge checks, and an explicit review of the two unserved configured patterns. Preserve the pilot's own source hashes and clocks.

A connectivity scan found all 1,029 distinct route edges and all 1,029 distinct consecutive edge pairs for the six served patterns in the recovered SUMO network. Vehicle class, lane and stop placement, launch inputs, and runtime parity remain separate checks.

### Recovered SUMO configuration executed locally

The bounded probe ran the original configuration with SUMO 1.29.0 and seed 51002. It first observed movement at simulation second 16. At second 120, L033 vehicle FLEET_L033_000 was moving at 6.66 m/s toward native stop STOP_792695298_2 and had departed native stop STOP_364551629_1 at second 80. Native observations are now available to validate the future trip-execution and stop-occurrence mapping. The configuration ends at 8,340 seconds, distinct from the separate 73B report's 10,800-second run.
