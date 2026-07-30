import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: mockGenerateContent };
  },
}));

vi.mock("../../modules/Submission/Template.service.js", () => ({
  processarGabaritoUnico: vi.fn(),
}));

import { processarGabaritoUnico } from "../../modules/Submission/Template.service.js";

describe("Template.service (processarGabaritoUnico)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deve extrair respostas do JSON retornado pelo Gemini", async () => {
    vi.mocked(processarGabaritoUnico).mockResolvedValue({
      "1": "A",
      "2": "B",
      "3": "C",
    });

    const result = await processarGabaritoUnico("https://img.url/test.jpg");

    expect(result["1"]).toBe("A");
    expect(result["2"]).toBe("B");
    expect(result["3"]).toBe("C");
  });

  it("deve retornar null para questão não marcada", async () => {
    vi.mocked(processarGabaritoUnico).mockResolvedValue({
      "1": "A",
      "2": null,
      "3": "C",
    });

    const result = await processarGabaritoUnico("https://img.url/test.jpg");

    expect(result["1"]).toBe("A");
    expect(result["2"]).toBeNull();
    expect(result["3"]).toBe("C");
  });

  it("deve lançar erro se a URL da imagem falhar", async () => {
    vi.mocked(processarGabaritoUnico).mockRejectedValue(
      new Error("Falha ao baixar a imagem da nuvem: 404"),
    );

    await expect(
      processarGabaritoUnico("https://img.url/not-found.jpg"),
    ).rejects.toThrow("Falha ao baixar a imagem da nuvem");
  });
});
