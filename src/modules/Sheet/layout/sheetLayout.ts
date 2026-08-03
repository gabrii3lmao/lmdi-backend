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
  marginBottom: 40, // Aumentado para dar mais espaço ao rodapé

  // Espaçamento entre colunas
  columnGap: 20,

  // Bolhas
  bubbleDiameter: 22,
  bubbleCenterSpacing: 28,

  // Questões
  rowHeight: 34,
  questionNumberWidth: 24,

  // Cabeçalho / Rodapé
  headerHeight: 125, // Aumentado para comportar os novos campos distribuídos
  footerHeight: 45, // Aumentado para um rodapé mais proeminente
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

  // Calculamos a capacidade MÁXIMA física da folha
  const maxQuestionsPerColumn = computeQuestionsPerColumn();
  const columnsCount = 2;
  const maxQuestionsPerPage = maxQuestionsPerColumn * columnsCount;
  const pagesCount = Math.max(
    1,
    Math.ceil(questionsCount / maxQuestionsPerPage),
  );

  const questions: SheetLayout["questions"] = [];

  for (let p = 0; p < pagesCount; p++) {
    // Descobre quantas questões vão entrar especificamente nesta página
    const firstQuestionIndex = p * maxQuestionsPerPage;
    const questionsOnThisPage = Math.min(
      maxQuestionsPerPage,
      questionsCount - firstQuestionIndex,
    );

    // Distribui de forma equilibrada (responsiva) nas colunas desta página
    const activeQuestionsPerColumn = Math.ceil(
      questionsOnThisPage / columnsCount,
    );

    for (let i = 0; i < questionsOnThisPage; i++) {
      const globalIndex = firstQuestionIndex + i;

      const columnIndex = Math.floor(i / activeQuestionsPerColumn);
      const rowIndex = i % activeQuestionsPerColumn;

      questions.push({
        questionNumber: globalIndex + 1,
        pageIndex: p,
        columnIndex,
        rowIndex,
      });
    }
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
    questionsPerColumn: maxQuestionsPerColumn,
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
