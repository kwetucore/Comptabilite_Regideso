import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../../app/api";
import type { Invoice, Receipt, SearchHit } from "../../app/api";
import { errorText } from "../../app/errors";
import { date, money } from "../../app/format";
import { useAppI18n } from "../../app/i18n";
import { Alert, Badge, Modal, Table } from "../../app/ui";
import { invoiceLineLabel } from "../i18nData";

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.64rem] font-semibold tracking-[0.1em] uppercase text-ink-400">{label}</dt>
      <dd className="mt-0.5 text-[0.86rem] text-ink-900">{children}</dd>
    </div>
  );
}

/**
 * Fiche en lecture seule ouverte depuis la recherche globale : une facture
 * d'abonné ou un reçu d'encaissement produit par le guichet. Les données
 * viennent de `/invoices/{id}` et `/payments/{id}`, sous les mêmes droits que
 * le reste de l'espace comptable.
 */
export function RecordPeek({ hit, onClose }: { hit: SearchHit; onClose: () => void }) {
  const { t, lang } = useAppI18n();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let live = true;
    setInvoice(null);
    setReceipt(null);
    setFailure("");
    const loading =
      hit.kind === "invoice" ? api.invoices.get(hit.id) : api.payments.receipt(hit.id);
    loading
      .then((data) => {
        if (!live) return;
        if (hit.kind === "invoice") setInvoice(data as Invoice);
        else setReceipt(data as Receipt);
      })
      .catch((error) => {
        if (live) setFailure(errorText(error, t));
      });
    return () => {
      live = false;
    };
  }, [hit, t]);

  const heading = `${hit.kind === "invoice" ? t.search.kinds.invoice : t.search.kinds.payment} · ${hit.title}`;
  const receiptMethod = receipt
    ? ((t.invoices.methods as Record<string, string>)[receipt.method] ?? receipt.method)
    : "";

  return (
    <Modal open title={heading} onClose={onClose} wide>
      {failure && <Alert tone="danger">{failure}</Alert>}
      {!failure && !invoice && !receipt && (
        <p className="py-4 text-[0.85rem] text-ink-400">{t.common.loading}</p>
      )}

      {invoice && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              tone={
                invoice.status === "PAYEE"
                  ? "success"
                  : invoice.status === "ANNULEE"
                    ? "neutral"
                    : invoice.status === "PARTIELLE"
                      ? "water"
                      : "warning"
              }
            >
              {t.invoices.statuses[invoice.status]}
            </Badge>
            <span className="code-id text-[0.8rem] text-ink-600">{invoice.number}</span>
          </div>

          <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-3">
            <Info label={t.invoices.subscriber}>{invoice.subscriberName}</Info>
            <Info label={t.common.reference}>{invoice.subscriberReference}</Info>
            <Info label={t.common.site}>{invoice.siteName}</Info>
            <Info label={t.invoices.period}>
              {t.months[invoice.periodMonth - 1]} {invoice.periodYear}
            </Info>
            <Info label={t.invoices.water}>{money(invoice.amountWater, lang)}</Info>
            <Info label={t.invoices.fixed}>{money(invoice.amountFixed, lang)}</Info>
            <Info label={t.invoices.vat}>{money(invoice.amountVat, lang)}</Info>
            <Info label={t.invoices.total}>
              <strong>{money(invoice.total, lang)}</strong>
            </Info>
            <Info label={t.invoices.paid}>{money(invoice.paidAmount, lang)}</Info>
            <Info label={t.invoices.balance}>
              <strong className={invoice.balance > 0 ? "text-danger-600" : "text-emerald-700"}>
                {money(invoice.balance, lang)}
              </strong>
            </Info>
            <Info label={t.common.date}>{date(invoice.issuedOn, lang)}</Info>
            <Info label={t.accounting.supplierDueDate}>{date(invoice.dueOn, lang)}</Info>
          </dl>

          <div>
            <p className="mb-2 text-[0.7rem] font-semibold tracking-[0.1em] uppercase text-ink-400">
              {t.invoices.lines}
            </p>
            <Table
              rows={invoice.lines}
              keyOf={(row) => row.label}
              empty={t.common.empty}
              minWidth="min-w-0"
              columns={[
                { header: t.accounting.label, cell: (row) => invoiceLineLabel(row.label, lang) },
                { header: t.invoices.quantity, align: "right", cell: (row) => String(row.quantity) },
                { header: t.common.amount, align: "right", cell: (row) => money(row.amount, lang) },
              ]}
            />
          </div>
        </div>
      )}

      {receipt && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="code-id text-[0.8rem] text-ink-600">{receipt.receiptNumber}</span>
            <Badge tone="success">{receiptMethod}</Badge>
          </div>

          <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-3">
            <Info label={t.invoices.subscriber}>{receipt.subscriberName}</Info>
            <Info label={t.common.reference}>{receipt.subscriberReference}</Info>
            <Info label={t.common.site}>{receipt.siteName}</Info>
            <Info label={t.invoices.number}>{receipt.invoiceNumber}</Info>
            <Info label={t.invoices.method}>{receiptMethod}</Info>
            <Info label={t.invoices.payer}>{receipt.payerName ?? "—"}</Info>
            <Info label={t.invoices.cashier}>{receipt.cashierName}</Info>
            <Info label={t.common.date}>{date(receipt.businessDate, lang)}</Info>
            <Info label={t.invoices.amount}>
              <strong>{money(receipt.amount, lang)}</strong>
            </Info>
            <Info label={t.invoices.total}>{money(receipt.invoiceTotal, lang)}</Info>
            <Info label={t.invoices.balance}>
              <strong className={receipt.balance > 0 ? "text-danger-600" : "text-emerald-700"}>
                {money(receipt.balance, lang)}
              </strong>
            </Info>
          </dl>
        </div>
      )}
    </Modal>
  );
}
