package ma.casatransit.operations.internal;

import com.mongodb.MongoException;
import com.mongodb.ReadConcern;
import com.mongodb.client.MongoCollection;
import com.mongodb.client.model.Filters;
import com.mongodb.client.model.Indexes;
import com.mongodb.client.model.Sorts;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.bson.Document;
import org.bson.conversions.Bson;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
class LiveFleet {
    static final String TOPIC_PREFIX = "/topic/staff/runs/";
    static final String TOPIC_SUFFIX = "/projection";
    private static final long SIM_STALE_MS = 15_000;
    private static final Duration HEARTBEAT_LIMIT = Duration.ofSeconds(15);

    record Coverage(String line, String direction, UUID patternId) {}
    record Context(UUID runId, String mode, UUID networkVersionId, UUID planVersionId, String serviceDate,
                   int serviceOriginSeconds, List<Coverage> coverage) {}
    record Position(double longitude, double latitude) {}
    record Vehicle(String vehicleInstanceId, String tripExecutionId, String patternId, String physicalBus,
                   String line, String direction, Position position, double speedMps, Integer occupancy, int capacity,
                   long observedSimTimeMs, String capturedAtUtc, boolean stale, String nextPatternStopId, List<?> eta) {
        Vehicle withStale(boolean value) {
            return new Vehicle(vehicleInstanceId, tripExecutionId, patternId, physicalBus, line, direction, position,
                speedMps, occupancy, capacity, observedSimTimeMs, capturedAtUtc, value, nextPatternStopId, eta);
        }
    }
    record Snapshot(int schemaVersion, UUID runId, UUID streamEpoch, long revision, long simTimeMs, String status,
                    String availability, Instant generatedAtUtc, List<Vehicle> vehicles) {}
    record Delta(int schemaVersion, UUID runId, UUID streamEpoch, long previousRevision, long revision, long simTimeMs,
                 String status, String availability, List<Vehicle> upserts, List<String> removedVehicleIds,
                 boolean resyncRequired) {}
    record Stop(String patternStopId, String sourceStopId, int index, String name,
                Integer scheduledArrivalS, Integer scheduledDepartureS, Long observedArrivalSimTimeMs,
                Long observedDepartureSimTimeMs, Integer arrivalDeviationS, Integer departureDeviationS) {}
    record VehicleDetail(Vehicle vehicle, Long originDepartureSimTimeMs, Long lastDepartureSimTimeMs,
                         String lastDepartedPatternStopId, Integer progressIndex, Integer remainingStopCount,
                         List<Stop> stops) {}
    private record Run(UUID id, UUID attempt, long clock, long ack, String state, Instant heartbeat, String manifest) {}
    private record Frame(Snapshot snapshot, Map<String, Vehicle> vehicles) {}

    private final JdbcTemplate jdbc;
    private final ObjectProvider<MongoTemplate> mongo;
    private final ObjectProvider<SimpMessagingTemplate> stream;
    private final ObjectMapper json;
    private final UUID epoch = UUID.randomUUID();
    private Frame current;
    private Run projectedRun;
    private boolean indexed;

    LiveFleet(JdbcTemplate jdbc, ObjectProvider<MongoTemplate> mongo, ObjectProvider<SimpMessagingTemplate> stream,
              ObjectMapper json) {
        this.jdbc = jdbc;
        this.mongo = mongo;
        this.stream = stream;
        this.json = json;
    }

    Context active() {
        Run active = getRun("s.slot_key='SUMO'", null);
        if (active == null) return new Context(null, "NO_ACTIVE_RUN", null, null, null, 0, List.of());
        JsonNode manifest = parse(active.manifest()), profile = manifest.path("profile");
        var items = new java.util.LinkedHashSet<Coverage>();
        profile.path("trips").fields().forEachRemaining(entry -> {
            JsonNode trip = entry.getValue();
            items.add(new Coverage(trip.path("line").asText(), trip.path("direction").asText(),
                UUID.fromString(manifest.path("patternBindings").path(entry.getKey()).asText())));
        });
        return new Context(active.id(), "SIMULATION_DEMO", UUID.fromString(manifest.path("networkVersionId").asText()),
            UUID.fromString(manifest.path("planVersionId").asText()), profile.path("serviceDate").asText(),
            profile.path("serviceOriginSeconds").asInt(), List.copyOf(items));
    }

    boolean isActive(UUID run) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT EXISTS(SELECT 1 FROM simulation.execution_slot WHERE run_id=?)
            """, Boolean.class, run));
    }

    synchronized Snapshot snapshot(UUID id) {
        if (current != null && current.snapshot().runId().equals(id)) return current.snapshot();
        Run run = getRun("r.id=?", id);
        if (run == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown simulation run");
        if (!isActive(id)) return new Snapshot(1, id, epoch, 0, run.clock(), run.state(), "ENDED", Instant.now(), List.of());
        refresh();
        if (current != null && current.snapshot().runId().equals(id)) return current.snapshot();
        return new Snapshot(1, id, epoch, 0, run.clock(), run.state(), "STARTING", Instant.now(), List.of());
    }

    synchronized VehicleDetail vehicle(UUID id, String vehicleId) {
        Snapshot frame = snapshot(id);
        Vehicle vehicle = frame.vehicles().stream().filter(v -> v.vehicleInstanceId().equals(vehicleId)).findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vehicle is outside the active projection"));

        int originSeconds = projectedRun == null ? 0 : parse(projectedRun.manifest()).path("profile").path("serviceOriginSeconds").asInt();
        List<Stop> stops = jdbc.query("""
            SELECT item->>'id', item->>'name', ord
            FROM transport.route_pattern p, jsonb_array_elements(p.stops) WITH ORDINALITY AS data(item,ord)
            WHERE p.id=? ORDER BY ord
            """, (rs, row) -> {
                int index = rs.getInt(3) - 1;
                return new Stop(stopOccurrenceId(vehicle.patternId(), index), rs.getString(1), index,
                    rs.getString(2), null, null, null, null, null, null);
            }, UUID.fromString(vehicle.patternId()));

        if (projectedRun == null || !id.equals(projectedRun.id())) {
            return new VehicleDetail(vehicle, null, null, null, null, stops.size(), stops);
        }

        Map<String, StopObservation> observations = new LinkedHashMap<>();
        Long origin = null;
        Long last = null;
        String lastStop = null;
        int progressIndex = -1;
        try {
            var query = Filters.and(scope(projectedRun), Filters.eq("kind", "STOP_EVENT"),
                Filters.lte("availableClockMs", frame.simTimeMs()),
                Filters.eq("event.payload.tripExecutionId", vehicle.tripExecutionId()));
            for (Document event : collection().find(query).sort(Sorts.ascending("sequence"))) {
                Document payload = event.get("event", Document.class).get("payload", Document.class);
                int sourceStopIndex = ((Number) payload.get("sourceStopIndex")).intValue();
                String patternStopId = payload.getString("patternStopId");
                long observedSimTimeMs = event.getLong("simTimeMs");
                Integer scheduledS = payload.get("scheduledTimeS", Integer.class);
                String eventType = payload.getString("eventType");
                var observation = observations.computeIfAbsent(patternStopId, key -> new StopObservation());
                if (scheduledS != null && "ARRIVAL".equals(eventType)) {
                    observation.scheduledArrivalS = scheduledS;
                    observation.arrivalSimTimeMs = observedSimTimeMs;
                    observation.arrivalDeviationS = deviationSeconds(originSeconds, observedSimTimeMs, scheduledS);
                }
                if (scheduledS != null && "DEPARTURE".equals(eventType)) {
                    observation.scheduledDepartureS = scheduledS;
                    observation.departureSimTimeMs = observedSimTimeMs;
                    observation.departureDeviationS = Long.valueOf(originSeconds + Math.round(observedSimTimeMs / 1000.0) - scheduledS).intValue();
                    last = observedSimTimeMs;
                    lastStop = patternStopId;
                    progressIndex = Math.max(progressIndex, sourceStopIndex);
                }
                if (sourceStopIndex == 0 && "DEPARTURE".equals(eventType)) origin = observedSimTimeMs;
            }
        } catch (MongoException unavailable) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Observed stop departures are unavailable");
        }

        var enriched = new ArrayList<Stop>(stops.size());
        for (Stop stop : stops) {
            var observation = observations.get(stop.patternStopId());
            enriched.add(observation == null
                ? stop
                : new Stop(stop.patternStopId(), stop.sourceStopId(), stop.index(), stop.name(),
                    observation.scheduledArrivalS, observation.scheduledDepartureS,
                    observation.arrivalSimTimeMs, observation.departureSimTimeMs,
                    observation.arrivalDeviationS, observation.departureDeviationS));
        }
        int remaining = progressIndex < 0 ? enriched.size() : Math.max(0, enriched.size() - progressIndex - 1);
        return new VehicleDetail(vehicle, origin, last, lastStop, progressIndex,
            remaining, List.copyOf(enriched));
    }

    private static class StopObservation {
        Integer scheduledArrivalS;
        Integer scheduledDepartureS;
        Long arrivalSimTimeMs;
        Long departureSimTimeMs;
        Integer arrivalDeviationS;
        Integer departureDeviationS;
    }

    @Scheduled(fixedDelay = 1000)
    synchronized void refresh() {
        Run run = getRun("s.slot_key='SUMO'", null);
        if (current != null && (run == null || !run.id().equals(current.snapshot().runId()))) {
            Run previous = getRun("r.id=?", current.snapshot().runId());
            if (previous != null) publish(previous, "ENDED", previous.clock(), Map.of());
            current = null;
            projectedRun = null;
        }
        if (run == null) return;
        if (!"RUNNING".equals(run.state())) {
            publish(run, "STARTING", run.clock(), Map.of());
            return;
        }
        if (run.heartbeat() == null || Duration.between(run.heartbeat(), Instant.now()).compareTo(HEARTBEAT_LIMIT) > 0) {
            publish(run, "STALE", run.clock(), staleVehicles());
            return;
        }
        if (run.ack() == 0) {
            publish(run, "STARTING", run.clock(), Map.of());
            return;
        }
        try {
            var events = collection();
            Document newest = events.find(scope(run)).sort(Sorts.descending("sequence")).limit(1).first();
            if (newest == null) {
                publish(run, "UNAVAILABLE", run.clock(), staleVehicles());
                return;
            }
            long clock = Math.max(run.clock(), newest.getLong("availableClockMs"));
            var positions = new TreeMap<String, Vehicle>();
            Bson recent = Filters.and(scope(run), Filters.eq("kind", "VEHICLE_OBSERVATION"),
                Filters.gte("simTimeMs", Math.max(0, clock - SIM_STALE_MS)), Filters.lte("availableClockMs", clock));
            for (Document row : events.find(recent).sort(Sorts.descending("sequence"))) {
                var event = row.get("event", Document.class);
                var payload = event.get("payload", Document.class);
                var position = payload.get("position", Document.class);
                var id = payload.getString("vehicleInstanceId");
                positions.putIfAbsent(id, new Vehicle(id, payload.getString("tripExecutionId"), payload.getString("patternId"),
                    row.getString("physicalBus"), row.getString("line"), row.getString("direction"),
                    new Position(number(position, "longitude").doubleValue(), number(position, "latitude").doubleValue()),
                    number(payload, "speedMps").doubleValue(), number(payload, "occupancy").intValue(),
                    number(payload, "capacity").intValue(), row.getLong("simTimeMs"), event.getString("capturedAtUtc"),
                    clock - row.getLong("simTimeMs") > 10_000, payload.getString("nextPatternStopId"), List.of()));
            }
            publish(run, "READY", clock, positions);
        } catch (MongoException unavailable) {
            publish(run, "UNAVAILABLE", run.clock(), staleVehicles());
        }
    }

    private void publish(Run run, String availability, long simClock, Map<String, Vehicle> vehicles) {
        projectedRun = run;
        Frame previous = current;
        long clock = previous == null ? simClock : Math.max(simClock, previous.snapshot().simTimeMs());
        if (previous != null && previous.vehicles().equals(vehicles) && previous.snapshot().simTimeMs() == clock
                && previous.snapshot().status().equals(run.state()) && previous.snapshot().availability().equals(availability)) return;
        long revision = previous == null ? 1 : previous.snapshot().revision() + 1;
        Snapshot snapshot = new Snapshot(1, run.id(), epoch, revision, clock, run.state(), availability, Instant.now(),
            List.copyOf(vehicles.values()));
        current = new Frame(snapshot, Collections.unmodifiableMap(new LinkedHashMap<>(vehicles)));
        var upserts = new ArrayList<Vehicle>();
        var removed = new ArrayList<String>();
        for (var entry : vehicles.entrySet()) {
            if (previous == null || !entry.getValue().equals(previous.vehicles().get(entry.getKey()))) upserts.add(entry.getValue());
        }
        if (previous != null) previous.vehicles().keySet().stream().filter(id -> !vehicles.containsKey(id)).forEach(removed::add);
        stream.ifAvailable(template -> template.convertAndSend(TOPIC_PREFIX + run.id() + TOPIC_SUFFIX,
            new Delta(1, run.id(), epoch, revision - 1, revision, clock, run.state(), availability, upserts, removed, false)));
    }

    private Map<String, Vehicle> staleVehicles() {
        if (current == null) return Map.of();
        var stale = new TreeMap<String, Vehicle>();
        current.vehicles().forEach((key, value) -> stale.put(key, value.withStale(true)));
        return stale;
    }

    private Run getRun(String where, UUID id) {
        return jdbc.query("""
            SELECT r.id,a.id,coalesce(a.sim_time_ms,0),a.last_ack_sequence,r.status,a.heartbeat_at,r.input_manifest::text
            FROM simulation.run r JOIN simulation.execution_attempt a ON a.run_id=r.id
            LEFT JOIN simulation.execution_slot s ON s.attempt_id=a.id WHERE
            """ + where, (rs, row) -> new Run(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class), rs.getLong(3),
            rs.getLong(4), rs.getString(5), rs.getTimestamp(6) == null ? null : rs.getTimestamp(6).toInstant(), rs.getString(7)),
            id == null ? new Object[]{} : new Object[]{id}).stream().findFirst().orElse(null);
    }

    private MongoCollection<Document> collection() {
        var target = mongo.getIfAvailable();
        if (target == null) throw new MongoException("Application observation storage unavailable");
        var events = target.getCollection("simulation_events").withReadConcern(ReadConcern.MAJORITY);
        if (!indexed) {
            events.createIndex(Indexes.ascending("runId", "attemptId", "sequence"));
            events.createIndex(Indexes.ascending("runId", "attemptId", "kind", "simTimeMs"));
            indexed = true;
        }
        return events;
    }

    private Bson scope(Run run) {
        return Filters.and(Filters.eq("runId", run.id().toString()), Filters.eq("attemptId", run.attempt().toString()),
            Filters.lte("sequence", run.ack()));
    }

    private JsonNode parse(String raw) {
        try {
            return json.readTree(raw);
        } catch (IOException invalid) {
            throw new IllegalStateException("Invalid frozen pilot profile", invalid);
        }
    }

    static String stopOccurrenceId(String pattern, int index) {
        return UUID.nameUUIDFromBytes((pattern + "/" + index).getBytes(StandardCharsets.UTF_8)).toString();
    }

    private static Number number(Document document, String name) {
        return document.get(name, Number.class);
    }

    static int deviationSeconds(int originSeconds, long observedSimTimeMs, int scheduledServiceSeconds) {
        long observedServiceSeconds = originSeconds + Math.round(observedSimTimeMs / 1000.0);
        return (int) (observedServiceSeconds - scheduledServiceSeconds);
    }
}
