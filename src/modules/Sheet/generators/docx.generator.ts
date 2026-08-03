import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  AlignmentType,
  Document,
  Footer,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ISectionOptions,
} from "docx";
import type { SheetLayout } from "../layout/sheetSpec.js";
import { ALTERNATIVES } from "../layout/sheetLayout.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, "../../../assets/logo1.png");

// A5 em twips (1/20 de ponto): 148mm x 210mm
const PAGE_WIDTH_TWIPS = 8390;
const PAGE_HEIGHT_TWIPS = 11905;

const MARGIN_TOP_TWIPS = 900;
const MARGIN_BOTTOM_TWIPS = 760;
const MARGIN_SIDE_TWIPS = 600;

function loadLogo(): Buffer | null {
  try {
    return readFileSync(LOGO_PATH);
  } catch {
    return null;
  }
}

function alternativesText(questionNumber: number, choicesCount: number): string {
  const letters = ALTERNATIVES.slice(0, choicesCount)
    .map((l) => `\u25CB${l}`)
    .join("  ");
  return `${String(questionNumber).padStart(2, "0")}   ${letters}`;
}

function headerParagraphs(layout: SheetLayout): Paragraph[] {
  const { metadata } = layout;

  const paragraphs: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: metadata.title,
          bold: true,
          size: 30,
          color: "111827",
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 },
    }),
  ];

  if (metadata.className) {
    paragraphs.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Turma: ${metadata.className}`,
            size: 18,
            color: "4b5563",
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
      }),
    );
  }

  paragraphs.push(
    new Paragraph({
      children: [
        new TextRun({
          text: `Nome: ${"_".repeat(34)}`,
          size: 18,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Nº: ${"_".repeat(10)}    Data: ${metadata.date}`,
          size: 18,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: "Preencha completamente a bolha da alternativa escolhida, usando caneta preta. Não rasure.",
          size: 14,
          color: "6b7280",
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
    }),
  );

  return paragraphs;
}

function buildPageSection(
  layout: SheetLayout,
  pageIndex: number,
  logo: Buffer | null,
): ISectionOptions {
  const { questions, questionsPerColumn, choicesCount } = layout;

  const pageQuestions = questions.filter((q) => q.pageIndex === pageIndex);

  const grid: (number | null)[][] = Array.from(
    { length: questionsPerColumn },
    () => [null, null],
  );

  for (const q of pageQuestions) {
    grid[q.rowIndex][q.columnIndex] = q.questionNumber;
  }

  const headerRow: TableRow = new TableRow({
    tableHeader: true,
    children: [0, 1].map(() => {
      const letters = ALTERNATIVES.slice(0, choicesCount)
        .map((l) => l)
        .join("    ");
      return new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: `      ${letters}`,
                bold: true,
                size: 14,
                color: "9ca3af",
              }),
            ],
          }),
        ],
        margins: { top: 20, bottom: 40, left: 0, right: 0 },
      });
    }),
  });

  const tableRows: TableRow[] = [headerRow];

  for (let r = 0; r < questionsPerColumn; r++) {
    const cells = [0, 1].map((col) => {
      const qNum = grid[r][col];
      return new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text:
                  qNum === null
                    ? ""
                    : alternativesText(qNum, choicesCount),
                size: 18,
              }),
            ],
          }),
        ],
        margins: { top: 40, bottom: 40, left: 0, right: 0 },
      });
    });

    tableRows.push(new TableRow({ children: cells }));
  }

  return {
    properties: {
      page: {
        size: { width: PAGE_WIDTH_TWIPS, height: PAGE_HEIGHT_TWIPS },
        margin: {
          top: MARGIN_TOP_TWIPS,
          bottom: MARGIN_BOTTOM_TWIPS,
          left: MARGIN_SIDE_TWIPS,
          right: MARGIN_SIDE_TWIPS,
        },
      },
    },
    footers: {
      default: new Footer({
        children: [
          new Paragraph({
            children: [
              ...(logo
                ? [
                    new ImageRun({
                      type: "png",
                      data: logo,
                      transformation: { width: 22, height: 21 },
                    }),
                    new TextRun({ text: "  " }),
                  ]
                : []),
              new TextRun({
                text: "LetMeDoIt",
                bold: true,
                size: 18,
                color: "16a34a",
              }),
              new TextRun({
                text: `    Página ${pageIndex + 1} de ${layout.pagesCount}`,
                size: 14,
                color: "6b7280",
              }),
            ],
            alignment: AlignmentType.RIGHT,
          }),
        ],
      }),
    },
    children: [
      ...headerParagraphs(layout),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: tableRows,
      }),
    ],
  };
}

export async function renderSheetDocx(layout: SheetLayout): Promise<Buffer> {
  const logo = loadLogo();

  const sections: ISectionOptions[] = [];

  for (let p = 0; p < layout.pagesCount; p++) {
    sections.push(buildPageSection(layout, p, logo));
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Helvetica",
            size: 18,
          },
        },
      },
    },
    sections,
  });

  return Packer.toBuffer(doc);
}
