package cd.regideso.goma.security;

import cd.regideso.goma.web.ApiException;

import java.util.List;
import java.util.Locale;

/**
 * Règles de mot de passe appliquées côté serveur.
 *
 * Un mot de passe court est le premier défaut d'un système de recettes : la
 * règle est vérifiée ici, jamais seulement dans le navigateur.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 12;
    private static final int MAX_LENGTH = 128;

    private static final List<String> BANNED = List.of(
            "password", "motdepasse", "azerty", "qwerty", "regideso", "goma2026",
            "administrateur", "bienvenue", "welcome", "123456");

    private PasswordPolicy() {
    }

    public static void check(String username, String password) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw ApiException.badRequest("user.passwordTooShort",
                    "Le mot de passe doit contenir au moins " + MIN_LENGTH + " caractères");
        }
        if (password.length() > MAX_LENGTH) {
            throw ApiException.badRequest("user.passwordTooLong",
                    "Le mot de passe ne peut pas dépasser " + MAX_LENGTH + " caractères");
        }

        boolean upper = false;
        boolean lower = false;
        boolean digit = false;
        boolean other = false;
        for (char c : password.toCharArray()) {
            if (Character.isUpperCase(c)) {
                upper = true;
            } else if (Character.isLowerCase(c)) {
                lower = true;
            } else if (Character.isDigit(c)) {
                digit = true;
            } else {
                other = true;
            }
        }
        int classes = (upper ? 1 : 0) + (lower ? 1 : 0) + (digit ? 1 : 0) + (other ? 1 : 0);
        if (classes < 3) {
            throw ApiException.badRequest("user.passwordWeak",
                    "Mélangez majuscules, minuscules, chiffres et signes (trois familles au minimum)");
        }

        String normalised = password.toLowerCase(Locale.ROOT);
        if (username != null && !username.isBlank()
                && normalised.contains(username.toLowerCase(Locale.ROOT))) {
            throw ApiException.badRequest("user.passwordSameAsUsername",
                    "Le mot de passe ne peut pas contenir l'identifiant");
        }
        for (String banned : BANNED) {
            if (normalised.contains(banned)) {
                throw ApiException.badRequest("user.passwordWeak",
                        "Ce mot de passe est trop proche d'un mot de passe courant");
            }
        }
    }
}
