import type { Lang } from "../i18n";

/**
 * Formats par langue. L'anglais suit les conventions américaines : mois
 * avant le jour et horloge 12 h, sinon les dates anglaises restent
 * identiques aux dates françaises (« 02/12/2026 »).
 */
const LOCALES: Record<Lang, string> = { fr: "fr-FR", en: "en-US" };

export function money(value: number | null | undefined, lang: Lang = "fr"): string {
  const amount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat(LOCALES[lang], {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return lang === "en" ? `CDF ${formatted}` : `${formatted} CDF`;
}

export function number(value: number | null | undefined, lang: Lang = "fr", digits = 2): string {
  return new Intl.NumberFormat(LOCALES[lang], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value ?? 0));
}

export function date(value: string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const parsed = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALES[lang], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

export function dateTime(value: string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALES[lang], {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: lang === "en",
  }).format(parsed);
}

/** Heure seule ; l'anglais suit la même convention 12 h que dateTime. */
export function timeOfDay(value: string | null | undefined, lang: Lang = "fr"): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat(LOCALES[lang], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: lang === "en",
  }).format(parsed);
}

export function period(year: number, month: number, months: readonly string[]): string {
  const name = months[month - 1] ?? String(month);
  return `${name} ${year}`;
}

export function today(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function currentPeriod(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Identifiant d'idempotence : deux clics ne peuvent pas produire deux reçus. */
export function idempotencyKey(): string {
  const random = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(random, (b) => b.toString(16).padStart(2, "0")).join("");
}
