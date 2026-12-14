import { type ReactNode } from "react";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  ImageRun,
  AlignmentType,
  BorderStyle,
  WidthType,
  TableLayoutType,
} from "docx";
import { useSession } from "./session";

export type ReportColumn = {
  header: string;
  weight: number;
  align?: "left" | "center" | "right";
};

export type ReportExportData = {
  title: string;
  subtitle?: string;
  companyName?: string;
  site?: string;
  summary?: { label: string; value: string }[];
  columns: ReportColumn[];
  rows: string[][];
  totals?: string[];
  filename?: string;
  issuedBy?: string;
  dateTime?: string;
};

export function Report({
  id = "report",
  title,
  subtitle,
  meta = [],
  children,
}: {
  id?: string;
  title: string;
  subtitle?: string;
  meta?: { label: string; value: string }[];
  children: ReactNode;
}) {
  const { user } = useSession();
  const now = new Date();
  const dateStr = now.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div id={id} className="report-print" style={{ position: "relative", fontFamily: "Arial, Helvetica, sans-serif", color: "#000" }}>
      <div
        className="report-logo-corner"
        style={{
          position: "absolute",
          top: "0.86cm",
          right: "0",
          width: "1.97cm",
          textAlign: "right",
        }}
      >
        <img
          src="/regideso-logo.png"
          alt="REGIDESO"
          style={{ width: "1.97cm", height: "1.3cm", objectFit: "contain" }}
        />
      </div>

      <div style={{ marginRight: "2.3cm" }}>
        <p style={{ fontSize: "11px", fontWeight: 700, color: "#000", margin: "0 0 4px", textTransform: "uppercase" }}>
          Régie de Distribution d'Eau
        </p>
        <h1 style={{ fontSize: "13px", fontWeight: 700, color: "#000", margin: "0 0 2px", textTransform: "uppercase" }}>{title}</h1>
        {subtitle && <p style={{ fontSize: "9px", color: "#000", margin: "0 0 10px" }}>{subtitle}</p>}
      </div>

      <div style={{ marginRight: "2.3cm", marginBottom: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "2px 24px" }}>
          <div style={{ display: "flex", gap: "6px", fontSize: "9px", lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700, color: "#000" }}>Société :</span>
            <span style={{ color: "#000" }}>Régie de Distribution d'Eau</span>
          </div>
          {meta.map((item, index) => (
            <div key={index} style={{ display: "flex", gap: "6px", fontSize: "9px", lineHeight: 1.4 }}>
              <span style={{ fontWeight: 700, color: "#000" }}>{item.label} :</span>
              <span style={{ color: "#000" }}>{item.value}</span>
            </div>
          ))}
          <div style={{ display: "flex", gap: "6px", fontSize: "9px", lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700, color: "#000" }}>Établi par :</span>
            <span style={{ color: "#000" }}>{user?.fullName ?? "—"}</span>
          </div>
          <div style={{ display: "flex", gap: "6px", fontSize: "9px", lineHeight: 1.4 }}>
            <span style={{ fontWeight: 700, color: "#000" }}>Date et heure :</span>
            <span style={{ color: "#000" }}>{dateStr} · {timeStr}</span>
          </div>
        </div>
      </div>

      <div className="report-body" style={{ fontSize: "9px" }}>{children}</div>
    </div>
  );
}

export function printReport() {
  window.print();
}

export async function downloadReportAsWord(data: ReportExportData) {
  const companyName = data.companyName ?? "Régie de Distribution d'Eau";

  let logoBuffer: ArrayBuffer | null = null;
  try {
    const resp = await fetch("/regideso-logo.png");
    logoBuffer = await resp.arrayBuffer();
  } catch {
    logoBuffer = null;
  }

  const margin = 850;
  const contentWidth = 11906 - 2 * margin;

  const totalWeight = data.columns.reduce((s, c) => s + c.weight, 0) || 1;
  const colWidths = data.columns.map((c) => Math.round((contentWidth * c.weight) / totalWeight));

  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
  const borders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

  const toAlign = (a?: string) =>
    a === "center" ? AlignmentType.CENTER : a === "right" ? AlignmentType.RIGHT : AlignmentType.LEFT;

  const headerCell = (text: string, width: number, align: (typeof AlignmentType)[keyof typeof AlignmentType]) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders,
      children: [
        new Paragraph({
          alignment: align,
          spacing: { before: 40, after: 40 },
          children: [new TextRun({ text, bold: true, size: 18, color: "000000", font: "Arial" })],
        }),
      ],
    });

  const bodyCell = (text: string, width: number, align: (typeof AlignmentType)[keyof typeof AlignmentType], bold = false) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders,
      children: [
        new Paragraph({
          alignment: align,
          spacing: { before: 30, after: 30 },
          children: [new TextRun({ text, bold, size: 18, color: "000000", font: "Arial" })],
        }),
      ],
    });

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: data.columns.map((c, i) => headerCell(c.header, colWidths[i], toAlign(c.align))),
  });

  const bodyRows = data.rows.map(
    (row) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cell, i) => bodyCell(cell, colWidths[i], toAlign(data.columns[i]?.align), false)),
      }),
  );

  const totalRow =
    data.totals && data.totals.length
      ? new TableRow({
          cantSplit: true,
          children: data.totals.map((cell, i) => {
            return bodyCell(cell, colWidths[i], toAlign(data.columns[i]?.align), true);
          }),
        })
      : null;

  const table = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: colWidths,
    layout: TableLayoutType.FIXED,
    rows: [headerRow, ...bodyRows, ...(totalRow ? [totalRow] : [])],
  });

  const logoImage = logoBuffer
    ? new ImageRun({ data: logoBuffer, transformation: { width: 74, height: 49 }, type: "png" })
    : null;

  const headerTable = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: [contentWidth - 900, 900],
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: contentWidth - 900, type: WidthType.DXA },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            children: [
              new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: "Régie de Distribution d'Eau", bold: true, size: 22, color: "000000", font: "Arial" })] }),
            ],
          }),
          new TableCell({
            width: { size: 900, type: WidthType.DXA },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: logoImage ? [logoImage] : [],
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const summaryRows: { label: string; value: string }[] = data.summary ?? [];
  if (data.site && !summaryRows.some((r) => r.label === "SITE")) {
    summaryRows.unshift({ label: "SITE", value: data.site });
  }
  if (!summaryRows.some((r) => r.label === "SOCIÉTÉ" || r.label === "SOCIETE" || r.label === "COMPANY")) {
    summaryRows.unshift({ label: "SOCIÉTÉ", value: companyName });
  }
  if (data.issuedBy && !summaryRows.some((r) => r.label === "ÉTABLI PAR" || r.label === "ISSUED BY")) {
    summaryRows.push({ label: "ÉTABLI PAR", value: data.issuedBy });
  }
  if (data.dateTime && !summaryRows.some((r) => r.label === "DATE ET HEURE" || r.label === "DATE")) {
    summaryRows.push({ label: "DATE ET HEURE", value: data.dateTime });
  }

  const summaryTable =
    summaryRows.length > 0
      ? new Table({
          width: { size: contentWidth, type: WidthType.DXA },
          columnWidths: [Math.round(contentWidth * 0.35), Math.round(contentWidth * 0.65)],
          borders: {
            top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          },
          rows: summaryRows.map(
            (item) =>
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: Math.round(contentWidth * 0.35), type: WidthType.DXA },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    },
                    children: [
                      new Paragraph({
                        spacing: { before: 20, after: 20 },
                        children: [new TextRun({ text: item.label + " :", bold: true, size: 18, color: "000000", font: "Arial" })],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: Math.round(contentWidth * 0.65), type: WidthType.DXA },
                    borders: {
                      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                    },
                    children: [
                      new Paragraph({
                        spacing: { before: 20, after: 20 },
                        children: [new TextRun({ text: item.value, size: 18, color: "000000", font: "Arial" })],
                      }),
                    ],
                  }),
                ],
              }),
          ),
        })
      : null;

  const doc = new Document({
    styles: { default: { document: { run: { font: "Arial", size: 20 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: margin, bottom: margin, left: margin, right: margin },
          },
        },
        children: [
          headerTable,
          new Paragraph({ spacing: { before: 60, after: 40 }, children: [] }),
          new Paragraph({
            spacing: { before: 0, after: 20 },
            children: [new TextRun({ text: data.title.toUpperCase(), bold: true, size: 26, color: "000000", font: "Arial" })],
          }),
          ...(data.subtitle
            ? [new Paragraph({ spacing: { after: 100 }, children: [new TextRun({ text: data.subtitle, size: 18, color: "000000", font: "Arial" })] })]
            : []),
          new Paragraph({ spacing: { before: 40, after: 40 }, children: [] }),
          ...(summaryTable ? [summaryTable] : []),
          new Paragraph({ spacing: { before: 60, after: 60 }, children: [] }),
          table,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = data.filename ?? "rapport.docx";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}