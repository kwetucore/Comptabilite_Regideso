import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { fr } from "./fr";
import type { Dictionary } from "./fr";
import { en } from "./en";

export type Lang = "fr" | "en";

const dictionnaires: Record<Lang, Dictionary> = { fr, en };
const CLE_LANGUE = "regideso.lang";

type Contexte = {
  lang: Lang;
  setLang: (langue: Lang) => void;
  t: Dictionary;
};

const LanguageContext = createContext<Contexte | null>(null);

/** Langue initiale : toujours le français à l'ouverture / au rafraîchissement. */
function langueInitiale(): Lang {
  // On force le français à chaque chargement, quelle que soit la préférence
  // précédemment enregistrée, pour que l'interface s'ouvre toujours en français.
  try {
    window.localStorage.setItem(CLE_LANGUE, "fr");
  } catch {
    // Stockage indisponible : sans effet.
  }
  return "fr";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(langueInitiale);

  const setLang = useCallback((langue: Lang) => {
    setLangState(langue);
    try {
      window.localStorage.setItem(CLE_LANGUE, langue);
    } catch {
      // Stockage indisponible : sans effet.
    }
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
