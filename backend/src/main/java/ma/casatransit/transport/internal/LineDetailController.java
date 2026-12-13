package ma.casatransit.transport.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.SQLException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/staff/network-versions/{version}")
class LineDetailController {
    record Pattern(UUID id, String direction, String destination, String shapeId, JsonNode stops, JsonNode coordinates) {}
    record ScheduledTrip(String id, JsonNode times) {}
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    LineDetailController(JdbcTemplate jdbc, ObjectMapper json) { this.jdbc = jdbc; this.json = json; }

    @GetMapping("/patterns")
    List<Pattern> patterns(@PathVariable UUID version, @RequestParam String route) {
        return jdbc.query("""
            SELECT id,direction,destination,shape_id,stops,coordinates FROM transport.route_pattern
            WHERE network_version_id=? AND source_route_id=? ORDER BY direction,destination,shape_id,id
            """, (rs,n) -> {
                UUID id = rs.getObject(1, UUID.class);
                return new Pattern(id, rs.getString(2), rs.getString(3), rs.getString(4),
                    occurrences(id, tree(rs.getString(5))), tree(rs.getString(6)));
            }, version, route);
    }

    record StopLine(String sourceRouteId, String publicCode, String name) {}

    @GetMapping("/stop-lines")
    List<StopLine> stopLines(@PathVariable UUID version, @RequestParam String stop) {
        return jdbc.query("""
            SELECT DISTINCT i.external_route_id,d.public_code,d.name
            FROM transport.route_pattern p
            JOIN transport.line_identity i ON i.external_route_id=p.source_route_id
            JOIN transport.line_definition d ON d.line_id=i.id AND d.network_version_id=p.network_version_id
            WHERE p.network_version_id=? AND p.stops @> jsonb_build_array(jsonb_build_object('id', cast(? AS text)))
            ORDER BY d.public_code,i.external_route_id
            """, (rs, row) -> new StopLine(rs.getString(1), rs.getString(2), rs.getString(3)), version, stop);
    }

    @GetMapping("/patterns/{pattern}/trips")
    List<ScheduledTrip> trips(@PathVariable UUID version, @PathVariable UUID pattern, @RequestParam LocalDate date,
                              @RequestParam(defaultValue="0") int offset) {
        if (offset < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid offset");
        return jdbc.query("""
            SELECT t.source_id,jsonb_agg(jsonb_build_array(s.arrival_s,s.departure_s) ORDER BY s.sequence) AS times
            FROM transport.pattern_trip pt
            JOIN scheduling.imported_plan p ON p.network_version_id=pt.network_version_id
            JOIN scheduling.imported_trip t ON t.plan_id=p.id AND t.source_id=pt.trip_id
            JOIN scheduling.service_calendar c ON c.plan_id=p.id AND c.source_id=t.service_id
            LEFT JOIN scheduling.service_exception e ON e.plan_id=p.id AND e.service_id=c.source_id AND e.service_date=?
            JOIN scheduling.imported_stop_time s ON s.plan_id=p.id AND s.trip_id=t.source_id
            WHERE pt.network_version_id=? AND pt.pattern_id=?
              AND coalesce(e.added, ? BETWEEN c.starts AND c.ends AND (c.weekdays & ?) <> 0)
            GROUP BY t.source_id ORDER BY (array_agg(coalesce(s.departure_s,s.arrival_s) ORDER BY s.sequence))[1],
              t.source_id LIMIT 25 OFFSET ?
            """, (rs,n) -> new ScheduledTrip(rs.getString(1), tree(rs.getString(2))), date, version, pattern, date,
            1 << (date.getDayOfWeek().getValue() - 1), offset);
    }

    private JsonNode tree(String value) throws SQLException {
        try { return value == null ? null : json.readTree(value); }
        catch (com.fasterxml.jackson.core.JsonProcessingException invalid) { throw new SQLException("Invalid stored geometry or timetable", invalid); }
    }

    JsonNode occurrences(UUID pattern, JsonNode source) {
        var result = json.createArrayNode();
        for (int index = 0; index < source.size(); index++) {
            var occurrence = source.get(index).deepCopy();
            ((com.fasterxml.jackson.databind.node.ObjectNode) occurrence).put("patternStopId", patternStopId(pattern, index));
            result.add(occurrence);
        }
        return result;
    }

    static String patternStopId(UUID pattern, int index) {
        return UUID.nameUUIDFromBytes((pattern + "/" + index).getBytes(StandardCharsets.UTF_8)).toString();
    }
}
