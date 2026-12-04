package cd.regideso.goma;

import cd.regideso.goma.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableConfigurationProperties(AppProperties.class)
public class RegidesoApplication {

    public static void main(String[] args) {
        SpringApplication.run(RegidesoApplication.class, args);
    }

    /** Horloge unique : toutes les dates d'exploitation suivent l'heure de Goma. */
    @Bean
    Clock clock(AppProperties properties) {
        return Clock.system(ZoneId.of(properties.timezone()));
    }
}
