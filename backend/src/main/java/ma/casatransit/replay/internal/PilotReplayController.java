package ma.casatransit.replay.internal;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class PilotReplayController {
    private final Path archive;

    PilotReplayController(@Value("${app.replay.pilot-json:}") String archive) {
        this.archive = archive.isBlank() ? null : Path.of(archive);
    }

    @GetMapping(value = "/api/v1/staff/replay/pilot", produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Resource> replay() throws IOException {
        if (archive == null || !Files.isRegularFile(archive) || Files.size(archive) > 8L * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Pilot replay archive unavailable");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
            .contentType(MediaType.APPLICATION_JSON).body(new FileSystemResource(archive));
    }
}
