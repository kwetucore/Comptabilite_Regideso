import { useI18n } from "../i18n";
import { appFr } from "../i18n/appFr";
import { appEn } from "../i18n/appEn";

/** Textes de l'application, dans la langue choisie sur le site public. */
export function useAppI18n() {
  const { lang, setLang } = useI18n();
  return { lang, setLang, t: lang === "en" ? appEn : appFr };
}

export type AppText = ReturnType<typeof useAppI18n>["t"];
