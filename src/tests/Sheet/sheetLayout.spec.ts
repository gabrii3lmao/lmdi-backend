import { describe, it, expect } from "vitest";
import {
  buildSheetLayout,
  computeQuestionsPerColumn,
  computeColumnWidth,
  columnX,
  rowY,
} from "../../modules/Sheet/layout/sheetLayout.js";

function makeLayout(questionsCount: number, choicesCount = 5) {
  return buildSheetLayout({
    title: "AVALIAÇÃO DE MATEMÁTICA",
    className: "3º Ano A",
    questionsCount,
    choicesCount,
    date: "03/08/2026",
    code: "7A2K",
  });
}

describe("sheetLayout", () => {
  it("usa 2 colunas fixas", () => {
    const layout = makeLayout(20);
    expect(layout.columnsCount).toBe(2);
  });

  it("cabe 12 linhas por coluna na grade A5", () => {
    expect(computeQuestionsPerColumn()).toBe(12);
  });

  it("calcula a largura da coluna", () => {
    const width = computeColumnWidth();
    expect(width).toBeGreaterThan(150);
    expect(width).toBeLessThan(200);
  });

  it("pagina provas curtas em 1 página", () => {
    expect(makeLayout(10).pagesCount).toBe(1);
    expect(makeLayout(24).pagesCount).toBe(1);
  });

  it("pagina provas maiores em 2 páginas", () => {
    expect(makeLayout(25).pagesCount).toBe(2);
    expect(makeLayout(40).pagesCount).toBe(2);
  });

  it("preenche a coluna 0 antes de usar a coluna 1", () => {
    const layout = makeLayout(14);

    const q1 = layout.questions.find((q) => q.questionNumber === 1)!;
    const q2 = layout.questions.find((q) => q.questionNumber === 2)!;
    const q13 = layout.questions.find((q) => q.questionNumber === 13)!;

    expect(q1.columnIndex).toBe(0);
    expect(q1.rowIndex).toBe(0);
    expect(q2.columnIndex).toBe(0);
    expect(q2.rowIndex).toBe(1);
    expect(q13.columnIndex).toBe(1);
    expect(q13.rowIndex).toBe(0);
  });

  it("suporta 4 alternativas (A-D)", () => {
    const layout = makeLayout(10, 4);
    expect(layout.choicesCount).toBe(4);
  });

  it("posiciona as colunas em x distintos", () => {
    expect(columnX(0)).toBeLessThan(columnX(1));
  });

  it("posiciona as linhas com espacamento constante", () => {
    expect(rowY(1) - rowY(0)).toBe(34);
  });
});
