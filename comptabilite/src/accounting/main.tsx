import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { LanguageProvider } from "../i18n";
import { SessionProvider } from "../app/session";
import AccountingApp from "./AccountingApp";
import "../index.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Élément racine introuvable");
}

createRoot(container).render(
  <StrictMode>
    <LanguageProvider>
      <SessionProvider>
        <AccountingApp />
      </SessionProvider>
    </LanguageProvider>
  </StrictMode>,
);
