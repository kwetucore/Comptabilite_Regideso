import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { fr } from "./fr";
import type { Dictionary } from "./fr";
import { en } from "./en";

export type Lang = "fr" | "en";

const dictionnaires: Record<Lang, Dictionary> = { fr, en };
const CLE_STOCKAGE_OBSOLETE = "regideso.langue";

type Contexte = {
  lang: Lang;
  setLang: (langue: Lang) => void;
  t: Dictionary;
};

const LanguageContext = createContext<Contexte | null>(null);

/** Le site s'ouvre toujours en français ; le choix de langue ne vaut que pour la session. */
function langueInitiale(): Lang {
  try {
    // Supprime une ancienne préférence enregistrée (par exemple « en »).
    window.localStorage.removeItem(CLE_STOCKAGE_OBSOLETE);
  } catch {
    // Stockage indisponible (navigation privée) : sans effet, on reste en français.
  }
  return "fr";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(langueInitiale);

  const setLang = useCallback((langue: Lang) => {
    setLangState(langue);
  }, []);

  const t = dictionnaires[lang];

  useEffect(() => {
    document.documentElement.lang = lang;

    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.setAttribute("content", t.meta.description);
    }
  }, [lang, t]);

  const valeur = useMemo<Contexte>(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <LanguageContext.Provider value={valeur}>{children}</LanguageContext.Provider>;
}

export function useI18n(): Contexte {
  const contexte = useContext(LanguageContext);

  if (!contexte) {
    throw new Error("useI18n doit être utilisé dans un LanguageProvider");
  }

  return contexte;
}
