package cd.regideso.goma.config;

import cd.regideso.goma.web.MustChangePasswordInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Règle transverse : un mot de passe temporaire doit être remplacé avant tout
 * usage du système. Les routes d'authentification restent ouvertes pour
 * permettre ce changement.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final MustChangePasswordInterceptor mustChangePassword;

    public WebConfig(MustChangePasswordInterceptor mustChangePassword) {
        this.mustChangePassword = mustChangePassword;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(mustChangePassword)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/auth/**", "/api/health");
    }
}
