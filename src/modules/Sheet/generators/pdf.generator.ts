import PDFDocument from "pdfkit";
import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { SheetLayout } from "../layout/sheetSpec.js";
import type { SheetMetrics } from "../layout/sheetLayout.js";
import {
  SHEET_METRICS,
  ALTERNATIVES,
  columnX,
  rowY,
  computeColumnWidth,
} from "../layout/sheetLayout.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, "../../../assets/logo1.png");

const BRAND_GREEN = "#16a34a";
const COLUMN_HEADER_OFFSET = 16;

function loadLogo(): Buffer | null {
  try {
    return readFileSync(LOGO_PATH);
  } catch {
    return null;
  }
}

function drawReferenceBar(
  doc: PDFKit.PDFDocument,
  metrics: SheetMetrics,
  y: number,
): void {
  doc.rect(0, y, metrics.pageWidth, 6).fill("#000000");
}

function drawHeader(
  doc: PDFKit.PDFDocument,
  layout: SheetLayout,
  metrics: SheetMetrics,
): void {
  const { metadata } = layout;
  const m = metrics;
  const contentWidth = m.pageWidth - m.marginLeft - m.marginRight;
  const left = m.marginLeft;
  const top = m.marginTop;

  drawReferenceBar(doc, m, 0);

  doc
    .font("Helvetica-Bold")
    .fontSize(14)
    .fillColor("#111827")
    .text(metadata.title, left, top, {
      width: contentWidth,
      align: "center",
      lineBreak: false,
    });

  if (metadata.className) {
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#4b5563")
      .text(`Turma: ${metadata.className}`, left, top + 18, {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      });
  }

  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#111827")
    .text(`Nome: ${"_".repeat(34)}`, left, top + 36, {
      width: contentWidth,
      align: "center",
      lineBreak: false,
    });

  doc.text(`Nº: ${"_".repeat(10)}    Data: ${metadata.date}`, left, top + 54, {
    width: contentWidth,
    align: "center",
    lineBreak: false,
  });

  doc
    .fontSize(7)
    .fillColor("#6b7280")
    .text(
      "Preencha completamente a bolha da alternativa escolhida, usando caneta preta. Não rasure.",
      left,
      top + 72,
      {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      },
    );

  // Separador
  const separatorY = m.marginTop + m.headerHeight - 6;
  doc
    .moveTo(m.marginLeft, separatorY)
    .lineTo(m.pageWidth - m.marginRight, separatorY)
    .lineWidth(0.8)
    .strokeColor("#9ca3af")
    .stroke();
}

function bubbleCenterX(
  columnStartX: number,
  alternativeIndex: number,
  metrics: SheetMetrics,
): number {
  const m = metrics;
  return (
    columnStartX +
    m.questionNumberWidth +
    8 +
    m.bubbleDiameter / 2 +
    alternativeIndex * m.bubbleCenterSpacing
  );
}

function drawColumnHeaders(
  doc: PDFKit.PDFDocument,
  layout: SheetLayout,
  metrics: SheetMetrics,
): void {
  const m = metrics;
  const gridTop = m.marginTop + m.headerHeight;
  const headerY = gridTop + 4;

  for (let c = 0; c < layout.columnsCount; c++) {
    const x = columnX(c, m);

    for (let k = 0; k < layout.choicesCount; k++) {
      const letter = ALTERNATIVES[k];
      if (!letter) continue;

      const centerX = bubbleCenterX(x, k, m);

      doc
        .font("Helvetica-Bold")
        .fontSize(7)
        .fillColor("#9ca3af")
        .text(letter, centerX - 2, headerY, {
          lineBreak: false,
        });
    }
  }
}

function drawRow(
  doc: PDFKit.PDFDocument,
  questionNumber: number,
  choicesCount: number,
  x: number,
  y: number,
  metrics: SheetMetrics,
): void {
  const m = metrics;
  const centerY = y + m.rowHeight / 2;

  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor("#111827")
    .text(String(questionNumber).padStart(2, "0"), x, centerY - 4, {
      width: m.questionNumberWidth,
      align: "right",
      lineBreak: false,
    });

  for (let k = 0; k < choicesCount; k++) {
    const centerX = bubbleCenterX(x, k, m);

    doc
      .circle(centerX, centerY, m.bubbleDiameter / 2)
      .lineWidth(1.4)
      .strokeColor("#111827")
      .stroke();

    const letter = ALTERNATIVES[k];
    if (letter) {
      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#111827")
        .text(letter, centerX - 2.5, centerY - 3.5, {
          lineBreak: false,
        });
    }
  }
}

function drawGuideLines(
  doc: PDFKit.PDFDocument,
  layout: SheetLayout,
  pageIndex: number,
  metrics: SheetMetrics,
): void {
  const m = metrics;
  const gridTop = m.marginTop + m.headerHeight;

  for (let c = 0; c < layout.columnsCount; c++) {
    const x = columnX(c, m);
    const columnWidth = computeColumnWidth(m);

    for (let r = 5; r <= layout.questionsPerColumn; r += 5) {
      const y = gridTop + COLUMN_HEADER_OFFSET + r * m.rowHeight;

      doc
        .moveTo(x, y)
        .lineTo(x + columnWidth, y)
        .lineWidth(0.4)
        .strokeColor("#e5e7eb")
        .stroke();
    }
  }
}

function drawFooter(
  doc: PDFKit.PDFDocument,
  layout: SheetLayout,
  pageIndex: number,
  logo: Buffer | null,
  metrics: SheetMetrics,
): void {
  const m = metrics;

  drawReferenceBar(doc, m, m.pageHeight - 6);

  const footerY = m.pageHeight - m.marginBottom - 8;

  doc
    .font("Helvetica")
    .fontSize(7)
    .fillColor("#6b7280")
    .text(`Página ${pageIndex + 1} de ${layout.pagesCount}`, m.marginLeft, footerY, {
      lineBreak: false,
    });

  // Logo + wordmark alinhados à direita
  const wordmark = "LetMeDoIt";
  const logoSize = 14;
  doc.font("Helvetica-Bold").fontSize(9);
  const wordmarkWidth = doc.widthOfString(wordmark);
  const totalWidth = wordmarkWidth + (logo ? logoSize + 4 : 0);
  let x = m.pageWidth - m.marginRight - totalWidth;

  if (logo) {
    doc.image(logo, x, footerY - 2, {
      width: logoSize,
      height: logoSize * (220 / 225),
    });
    x += logoSize + 4;
  }

  doc
    .fillColor(BRAND_GREEN)
    .text(wordmark, x, footerY, { lineBreak: false });
}

export function renderSheetPdf(layout: SheetLayout): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const m = SHEET_METRICS;

      const doc = new PDFDocument({
        size: [m.pageWidth, m.pageHeight],
        margin: 0,
        autoFirstPage: false,
      });

      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const logo = loadLogo();

      for (let p = 0; p < layout.pagesCount; p++) {
        doc.addPage({ size: [m.pageWidth, m.pageHeight], margin: 0 });

        drawHeader(doc, layout, m);
        drawColumnHeaders(doc, layout, m);

        const pageQuestions = layout.questions.filter(
          (q) => q.pageIndex === p,
        );

        for (const q of pageQuestions) {
          const x = columnX(q.columnIndex, m);
          const y = rowY(q.rowIndex, m) + COLUMN_HEADER_OFFSET;
          drawRow(doc, q.questionNumber, layout.choicesCount, x, y, m);
        }

        drawGuideLines(doc, layout, p, m);
        drawFooter(doc, layout, p, logo, m);
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
