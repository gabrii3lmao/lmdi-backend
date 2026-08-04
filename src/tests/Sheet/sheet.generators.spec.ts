import { describe, it, expect } from "vitest";
import { buildSheetLayout } from "../../modules/Sheet/layout/sheetLayout.js";
import { renderSheetPdf } from "../../modules/Sheet/generators/pdf.generator.js";
import { renderSheetDocx } from "../../modules/Sheet/generators/docx.generator.js";
import { renderSheetImage } from "../../modules/Sheet/generators/image.generator.js";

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

describe("renderSheetPdf", () => {
  it("gera um buffer PDF válido", async () => {
    const pdf = await renderSheetPdf(makeLayout(20));

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it("gera múltiplas páginas para provas longas", async () => {
    const pdf = await renderSheetPdf(makeLayout(40));

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(20000);
  });

  it("não recebe nem expõe a resposta correta (answerKey)", () => {
    const layout = makeLayout(10) as unknown as Record<string, unknown>;

    expect("answerKey" in layout).toBe(false);
  });
});

describe("renderSheetDocx", () => {
  it("gera um buffer DOCX válido (zip)", async () => {
    const docx = await renderSheetDocx(makeLayout(20));

    expect(docx.subarray(0, 2).toString()).toBe("PK");
    expect(docx.length).toBeGreaterThan(1000);
  });

  it("gera DOCX para 5 alternativas", async () => {
    const docx = await renderSheetDocx(makeLayout(40, 5));

    expect(docx.subarray(0, 2).toString()).toBe("PK");
    expect(docx.length).toBeGreaterThan(1000);
  });
});

describe("renderSheetImage", () => {
  it("gera um buffer PNG válido para página única", async () => {
    const image = await renderSheetImage(makeLayout(10));

    expect(image[0]).toBe(0x89);
    expect(image[1]).toBe(0x50);
    expect(image[2]).toBe(0x4e);
    expect(image[3]).toBe(0x47);
    expect(image.length).toBeGreaterThan(1000);
  });

  it("gera imagem combinada para múltiplas páginas", async () => {
    const image = await renderSheetImage(makeLayout(40));

    expect(image[0]).toBe(0x89);
    expect(image[1]).toBe(0x50);
    expect(image[2]).toBe(0x4e);
    expect(image[3]).toBe(0x47);
    expect(image.length).toBeGreaterThan(10000);
  });
});
