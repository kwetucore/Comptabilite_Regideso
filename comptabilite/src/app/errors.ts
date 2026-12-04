import type { ApiError } from "./api";
import type { AppText } from "./i18n";

/** Traduit un code d'erreur renvoyé par l'API en message lisible. */
export function errorText(error: unknown, t: AppText): string {
  const code = (error as Partial<ApiError> | null)?.code;
  if (typeof code === "string") {
    const messages = t.errors as unknown as Record<string, string>;
    if (messages[code]) return messages[code];
  }
  return t.errors.generic;
}

/** Vrai lorsque le serveur a explicitement refusé pour cause de session. */
export function isSessionError(error: unknown): boolean {
  const code = (error as Partial<ApiError> | null)?.code;
  return code === "auth.required";
}
