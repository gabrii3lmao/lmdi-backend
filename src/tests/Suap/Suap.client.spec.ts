import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { SuapClient, SuapAuthError } from "../../modules/Suap/suap.client.js";
import { HttpException } from "../../config/errorHandler.js";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SuapClient", () => {
  let client: SuapClient;
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    process.env.SUAP_BASE_URL = "https://suap.test";
    client = new SuapClient();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  describe("authenticate", () => {
    it("envia matrícula e senha para /api/token/pair", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ access: "access-1", refresh: "refresh-1" }),
      );

      const result = await client.authenticate("202612345", "senha");

      expect(result).toEqual({ access: "access-1", refresh: "refresh-1" });
      expect(fetchMock).toHaveBeenCalledWith(
        "https://suap.test/api/token/pair",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            username: "202612345",
            password: "senha",
          }),
        }),
      );
    });

    it("converte 401 em SuapAuthError (422)", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "Unauthorized" }, 401));

      const error = await client.authenticate("x", "y").catch((err) => err);

      expect(error).toBeInstanceOf(SuapAuthError);
      expect(error).toMatchObject({
        statusCode: 422,
        code: "SUAP_AUTH_FAILED",
      });
    });

    it("converte 403 em HttpException 403", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "Forbidden" }, 403));

      await expect(client.authenticate("x", "y")).rejects.toMatchObject({
        statusCode: 403,
        code: "SUAP_FORBIDDEN",
      });
    });

    it("converte falha de rede em 502", async () => {
      fetchMock.mockRejectedValueOnce(new Error("network down"));

      await expect(client.authenticate("x", "y")).rejects.toMatchObject({
        statusCode: 502,
        code: "SUAP_UNAVAILABLE",
      });
    });
  });

  describe("listDiarios", () => {
    it("segue a paginação pelo campo next", async () => {
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse({
            count: 2,
            next: "https://suap.test/api/ensino/meus-diarios/2026/2/?page=2",
            previous: null,
            results: [{ id: 1 }],
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({
            count: 2,
            next: null,
            previous: null,
            results: [{ id: 2 }],
          }),
        );

      const result = await client.listDiarios("access-1", 2026, 2);

      expect(result).toEqual([{ id: 1 }, { id: 2 }]);
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        "https://suap.test/api/ensino/meus-diarios/2026/2/",
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer access-1",
          }),
        }),
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        "https://suap.test/api/ensino/meus-diarios/2026/2/?page=2",
        expect.anything(),
      );
    });

    it("recusa URL de paginação de outro domínio", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          count: 2,
          next: "https://evil.example/api/page=2",
          previous: null,
          results: [{ id: 1 }],
        }),
      );

      await expect(client.listDiarios("access-1", 2026, 2)).rejects.toMatchObject({
        statusCode: 502,
        code: "SUAP_INVALID_PAGINATION",
      });
    });

    it("converte erro 500 do SUAP em 502", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "boom" }, 500));

      await expect(client.listDiarios("access-1", 2026, 2)).rejects.toBeInstanceOf(
        HttpException,
      );
    });
  });
});
