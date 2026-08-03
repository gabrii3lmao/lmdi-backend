import type { SheetLayout } from "./sheetSpec.js";

export const A5_POINTS = {
  width: 419.53,
  height: 595.28,
};

export const ALTERNATIVES = ["A", "B", "C", "D", "E"] as const;

export interface SheetMetrics {
  pageWidth: number;
  pageHeight: number;

  marginLeft: number;
  marginRight: number;
  marginTop: number;
  marginBottom: number;

  columnGap: number;

  bubbleDiameter: number;
  bubbleCenterSpacing: number;

  rowHeight: number;
  questionNumberWidth: number;

  headerHeight: number;
  footerHeight: number;
}

export const SHEET_METRICS: SheetMetrics = {
  pageWidth: A5_POINTS.width,
  pageHeight: A5_POINTS.height,

  // Margens
  marginLeft: 28,
  marginRight: 28,
  marginTop: 32,
  marginBottom: 30,

  // Espaçamento entre colunas
  columnGap: 20,

  // Bolhas
  bubbleDiameter: 22,
  bubbleCenterSpacing: 28,

  // Questões
  rowHeight: 34,
  questionNumberWidth: 24,

  // Cabeçalho / Rodapé
  headerHeight: 96,
  footerHeight: 28,
};

export function computeColumnWidth(
  metrics: SheetMetrics = SHEET_METRICS,
): number {
  return (
    (metrics.pageWidth -
      metrics.marginLeft -
      metrics.marginRight -
      metrics.columnGap) /
    2
  );
}

export function computeQuestionsPerColumn(
  metrics: SheetMetrics = SHEET_METRICS,
): number {
  const usableHeight =
    metrics.pageHeight -
    metrics.marginTop -
    metrics.marginBottom -
    metrics.headerHeight -
    metrics.footerHeight;

  return Math.max(1, Math.floor(usableHeight / metrics.rowHeight));
}

export function buildSheetLayout(options: {
  title: string;
  className: string;
  questionsCount: number;
  choicesCount: number;
  date: string;
  code: string;
}): SheetLayout {
  const { title, className, questionsCount, choicesCount, date, code } =
    options;

  const questionsPerColumn = computeQuestionsPerColumn();
  const columnsCount = 2;
  const questionsPerPage = questionsPerColumn * columnsCount;
  const pagesCount = Math.max(1, Math.ceil(questionsCount / questionsPerPage));

  const questions: SheetLayout["questions"] = [];

  for (let i = 0; i < questionsCount; i++) {
    const pageIndex = Math.floor(i / questionsPerPage);

    const indexInsidePage = i % questionsPerPage;

    const columnIndex = Math.floor(indexInsidePage / questionsPerColumn);

    const rowIndex = indexInsidePage % questionsPerColumn;

    questions.push({
      questionNumber: i + 1,
      pageIndex,
      columnIndex,
      rowIndex,
    });
  }

  return {
    metadata: {
      title,
      className,
      date,
      code,
    },

    questionsCount,
    choicesCount,

    columnsCount,
    questionsPerColumn,
    pagesCount,

    questions,
  };
}

export function columnX(
  columnIndex: number,
  metrics: SheetMetrics = SHEET_METRICS,
): number {
  const columnWidth = computeColumnWidth(metrics);

  return metrics.marginLeft + columnIndex * (columnWidth + metrics.columnGap);
}

export function rowY(
  rowIndex: number,
  metrics: SheetMetrics = SHEET_METRICS,
): number {
  return (
    metrics.marginTop + metrics.headerHeight + rowIndex * metrics.rowHeight
  );
}
