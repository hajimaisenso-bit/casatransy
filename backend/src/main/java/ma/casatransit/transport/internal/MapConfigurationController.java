package ma.casatransit.transport.internal;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MapConfigurationController {
    record Configuration(String satelliteUrl) {}
    private final String satelliteUrl;

    MapConfigurationController(@Value("${app.map.maptiler-browser-key:}") String key) {
        satelliteUrl = key.matches("[A-Za-z0-9_-]+")
            ? "https://api.maptiler.com/tiles/satellite-v4/tiles.json?key=" + key : null;
    }

    @GetMapping("/api/v1/staff/map-config")
    Configuration configuration() { return new Configuration(satelliteUrl); }
}
