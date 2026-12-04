package cd.regideso.goma.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * Enregistrement explicite des propriétés : les classes étant des records,
 * elles sont liées par constructeur et ne doivent pas être des composants.
 */
@Configuration
@EnableConfigurationProperties({MailProperties.class, SecurityProperties.class, GoogleProperties.class})
public class PropertiesConfig {
}
