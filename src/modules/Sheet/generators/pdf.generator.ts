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

// Tamanhos de fonte (aumentados para melhorar a leitura por OCR)
const TITLE_FONT_SIZE = 18;
const HEADER_FONT_SIZE = 12;
const INSTRUCTION_FONT_SIZE = 8.5;
const COLUMN_HEADER_FONT_SIZE = 11;
const QUESTION_NUMBER_FONT_SIZE = 12;
const FOOTER_FONT_SIZE = 9;
const BRAND_FONT_SIZE = 11;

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
  logo: Buffer | null,
): void {
  const { metadata } = layout;
  const m = metrics;
  const contentWidth = m.pageWidth - m.marginLeft - m.marginRight;
  const left = m.marginLeft;
  const top = m.marginTop;

  drawReferenceBar(doc, m, 0);

  let currentY = top + 5;

  // Título
  doc
    .font("Helvetica-Bold")
    .fontSize(TITLE_FONT_SIZE)
    .fillColor("#111827")
    .text(metadata.title, left, currentY, {
      width: contentWidth,
      align: "center",
      lineBreak: false,
    });

  currentY += 30;

  doc.font("Helvetica").fontSize(HEADER_FONT_SIZE).fillColor("#111827");

  // Linha 1: Nome do Aluno
  doc.text("Nome:", left, currentY);
  const nomeLabelWidth = doc.widthOfString("Nome: ");
  doc
    .moveTo(left + nomeLabelWidth + 5, currentY + 12)
    .lineTo(left + contentWidth, currentY + 12)
    .lineWidth(0.5)
    .strokeColor("#9ca3af")
    .stroke();

  currentY += 24;

  // Linha 2: Professor e Turma
  doc.text("Professor:", left, currentY);
  const profLabelWidth = doc.widthOfString("Professor: ");
  const profLineEnd = left + contentWidth * 0.6;
  doc
    .moveTo(left + profLabelWidth + 5, currentY + 12)
    .lineTo(profLineEnd - 10, currentY + 12)
    .stroke();

  const turmaText = "Turma: ";

  doc.text(turmaText, profLineEnd, currentY);
  const turmaLabelWidth = doc.widthOfString(turmaText);
  doc
    .moveTo(profLineEnd + turmaLabelWidth + 5, currentY + 12)
    .lineTo(left + contentWidth, currentY + 12)
    .stroke();

  currentY += 24;

  // Linha 3: Nº e Data (Data alinhada à direita)
  doc.text("Nº:", left, currentY);
  const numLabelWidth = doc.widthOfString("Nº: ");

  const dataText = "Data: _____/_____/______";
  const dataTextWidth = doc.widthOfString(dataText);

  // Ponto exato onde a data deve começar para terminar grudada na margem direita
  const dataStartX = left + contentWidth - dataTextWidth;

  doc
    .moveTo(left + numLabelWidth + 5, currentY + 12)
    .lineTo(dataStartX - 15, currentY + 12) // A linha do Nº vai até 15px antes da Data
    .stroke();

  doc.text(dataText, dataStartX, currentY);

  currentY += 22;

  // Instruções de preenchimento
  doc
    .fontSize(INSTRUCTION_FONT_SIZE)
    .fillColor("#6b7280")
    .text(
      "Preencha completamente a bolha da alternativa escolhida, usando caneta preta. Não rasure.",
      left,
      currentY,
      {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      },
    );

  // Linha separadora
  const separatorY = m.marginTop + m.headerHeight - 4;
  doc
    .moveTo(m.marginLeft, separatorY)
    .lineTo(m.pageWidth - m.marginRight, separatorY)
    .lineWidth(1.2)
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

      doc.font("Helvetica-Bold").fontSize(COLUMN_HEADER_FONT_SIZE);
      const letterWidth = doc.widthOfString(letter);

      doc
        .fillColor("#0e141e")
        .text(letter, centerX - letterWidth / 2, headerY, {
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
    .fontSize(QUESTION_NUMBER_FONT_SIZE)
    .fillColor("#111827")
    .text(
      String(questionNumber).padStart(2, "0"),
      x,
      centerY - QUESTION_NUMBER_FONT_SIZE * 0.36,
      {
        width: m.questionNumberWidth,
        align: "right",
        lineBreak: false,
      },
    );

  for (let k = 0; k < choicesCount; k++) {
    const centerX = bubbleCenterX(x, k, m);

    doc
      .circle(centerX, centerY, m.bubbleDiameter / 2)
      .lineWidth(1.4)
      .strokeColor("#111827")
      .stroke();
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

  // Encontra quantas linhas de questões REALMENTE existem nesta página
  const pageQuestions = layout.questions.filter(
    (q) => q.pageIndex === pageIndex,
  );
  if (pageQuestions.length === 0) return;

  const maxRowsThisPage = pageQuestions.reduce(
    (max, q) => Math.max(max, q.rowIndex + 1),
    0,
  );

  for (let c = 0; c < layout.columnsCount; c++) {
    const x = columnX(c, m);
    const columnWidth = computeColumnWidth(m);

    // Desenha as linhas-guia APENAS até o máximo de questões presentes
    for (let r = 5; r <= maxRowsThisPage; r += 5) {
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

  // Sobe um pouco o conteúdo do rodapé para aproveitar o aumento da margem inferior
  const footerY = m.pageHeight - m.marginBottom - 10;

  doc
    .font("Helvetica")
    .fontSize(FOOTER_FONT_SIZE)
    .fillColor("#6b7280")
    .text(
      `Página ${pageIndex + 1} de ${layout.pagesCount}`,
      m.marginLeft,
      footerY,
      {
        lineBreak: false,
      },
    );

  // Logo + wordmark alinhados à direita (proporções aumentadas)
  const wordmark = "LetMeDoIt";
  const logoSize = 28; // Aumentado de 24 para 28

  doc.font("Helvetica-Bold").fontSize(BRAND_FONT_SIZE);
  const wordmarkWidth = doc.widthOfString(wordmark);
  const totalWidth = wordmarkWidth + (logo ? logoSize + 6 : 0);
  let x = m.pageWidth - m.marginRight - totalWidth;

  if (logo) {
    // Offset no eixo Y corrigido para manter a logo maior alinhada com o texto
    doc.image(logo, x, footerY - 8, {
      width: logoSize,
      height: logoSize * (220 / 225),
    });
    x += logoSize + 6;
  }

  doc.fillColor(BRAND_GREEN).text(wordmark, x, footerY, { lineBreak: false });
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

        drawHeader(doc, layout, m, logo);
        drawColumnHeaders(doc, layout, m);

        const pageQuestions = layout.questions.filter((q) => q.pageIndex === p);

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
