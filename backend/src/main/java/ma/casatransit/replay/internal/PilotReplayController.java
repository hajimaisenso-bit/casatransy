package ma.casatransit.replay.internal;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class PilotReplayController {
    private final Path archive;

    private record Recorded(UUID run, UUID attempt, String replayHash) {}
    private final JdbcTemplate jdbc;
    private final Path root;

    PilotReplayController(@Value("${app.replay.pilot-json:}") String archive,
                          @Value("${APP_SIMULATION_WORK_ROOT:}") String root, JdbcTemplate jdbc) {
        this.archive = archive.isBlank() ? null : Path.of(archive);
        this.root = root.isBlank() ? null : Path.of(root).toAbsolutePath().normalize();
        this.jdbc = jdbc;
    }

    @GetMapping(value = "/api/v1/staff/replay/pilot", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Resource> replay() throws IOException {
        if (root != null) {
            var recorded = jdbc.query("""
                SELECT r.id,a.attempt_id,a.replay_sha FROM simulation.pilot_archive a
                JOIN simulation.run r ON r.id=a.run_id WHERE r.status='COMPLETED'
                ORDER BY r.created_at DESC, r.id DESC LIMIT 1
                """, (rs, row) -> new Recorded(rs.getObject(1, UUID.class), rs.getObject(2, UUID.class),
                    rs.getString(3))).stream().findFirst();
            if (recorded.isPresent()) {
                var item = recorded.get();
                Path replay = root.resolve(item.run().toString()).resolve(item.attempt().toString()).resolve("final-replay.json");
                if (!Files.isRegularFile(replay) || Files.size(replay) > 16L * 1024 * 1024) {
                    throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Finalized replay unavailable");
                }
                byte[] data = Files.readAllBytes(replay);
                try {
                    String digest = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(data));
                    if (!digest.equals(item.replayHash())) {
                        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Finalized replay checksum differs");
                    }
                } catch (java.security.NoSuchAlgorithmException impossible) {
                    throw new IllegalStateException(impossible);
                }
                return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_JSON)
                    .body(new ByteArrayResource(data));
            }
        }
        if (archive == null || !Files.isRegularFile(archive) || Files.size(archive) > 8L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pilot replay archive unavailable");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .contentType(MediaType.APPLICATION_JSON).body(new FileSystemResource(archive));
    }
}
