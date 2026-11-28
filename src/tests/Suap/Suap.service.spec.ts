import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  SuapService,
  buildClassName,
  pickCurrentPeriod,
} from "../../modules/Suap/Suap.service.js";
import { SuapAuthError } from "../../modules/Suap/suap.client.js";
import { encrypt, decrypt } from "../../config/crypto.js";
import type { SuapClient } from "../../modules/Suap/suap.client.js";
import type { SuapRepository } from "../../modules/Suap/Suap.repository.js";
import type { ClassRepository } from "../../modules/Classes/Class.repository.js";

const mockDiario = {
  id: 101,
  ano_letivo: 2026,
  periodo_letivo: 2,
  componente_curricular: "Programação Web",
  professores: [],
  locais_de_aula: ["Lab 3"],
  data_inicio: "2026-08-01",
  data_fim: "2026-12-20",
  participantes: null,
};

describe("SuapService", () => {
  let service: SuapService;
  let clientMock: {
    authenticate: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    listPeriods: ReturnType<typeof vi.fn>;
    listDiarios: ReturnType<typeof vi.fn>;
  };
  let repoMock: {
    findByTeacherId: ReturnType<typeof vi.fn>;
    upsertConnection: ReturnType<typeof vi.fn>;
    touchLastSync: ReturnType<typeof vi.fn>;
    deleteByTeacherId: ReturnType<typeof vi.fn>;
  };
  let classRepoMock: {
    upsertBySuapDiario: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUAP_TOKEN_ENCRYPTION_KEY = "test-secret-key";

    clientMock = {
      authenticate: vi.fn(),
      refresh: vi.fn(),
      listPeriods: vi.fn(),
      listDiarios: vi.fn(),
    };

    repoMock = {
      findByTeacherId: vi.fn(),
      upsertConnection: vi.fn(),
      touchLastSync: vi.fn(),
      deleteByTeacherId: vi.fn(),
    };

    classRepoMock = {
      upsertBySuapDiario: vi.fn(),
    };

    service = new SuapService(
      repoMock as unknown as SuapRepository,
      clientMock as unknown as SuapClient,
      classRepoMock as unknown as ClassRepository,
    );
  });

  describe("authenticate", () => {
    it("guarda o refresh token cifrado e retorna os períodos", async () => {
      clientMock.authenticate.mockResolvedValue({
        access: "access-1",
        refresh: "refresh-1",
      });
      clientMock.listPeriods.mockResolvedValue([
        { ano_letivo: 2026, periodo_letivo: 2 },
      ]);
      repoMock.upsertConnection.mockResolvedValue({});

      const result = await service.authenticate("teacher-1", "202612345", "senha");

      expect(result.connected).toBe(true);
      expect(result.username).toBe("202612345");
      expect(result.periods).toHaveLength(1);

      const stored = repoMock.upsertConnection.mock.calls[0]![1];
      expect(stored.suapUsername).toBe("202612345");
      expect(stored.refreshTokenEnc).not.toBe("refresh-1");
      expect(decrypt(stored.refreshTokenEnc)).toBe("refresh-1");
    });

    it("propaga erro de credenciais inválidas", async () => {
      clientMock.authenticate.mockRejectedValue(new SuapAuthError());

      await expect(
        service.authenticate("teacher-1", "x", "y"),
      ).rejects.toMatchObject({ statusCode: 422, code: "SUAP_AUTH_FAILED" });
    });
  });

  describe("listDiarios", () => {
    it("renova o access token e devolve o resumo dos diários", async () => {
      repoMock.findByTeacherId.mockResolvedValue({
        suapUsername: "202612345",
        refreshTokenEnc: encrypt("refresh-1"),
      });
      clientMock.refresh.mockResolvedValue({ access: "access-2" });
      clientMock.listDiarios.mockResolvedValue([mockDiario]);

      const result = await service.listDiarios("teacher-1", 2026, 2);

      expect(clientMock.refresh).toHaveBeenCalledWith("refresh-1");
      expect(clientMock.listDiarios).toHaveBeenCalledWith("access-2", 2026, 2);
      expect(result).toEqual([
        {
          id: 101,
          anoLetivo: 2026,
          periodoLetivo: 2,
          componenteCurricular: "Programação Web",
          locaisDeAula: ["Lab 3"],
          dataInicio: "2026-08-01",
          dataFim: "2026-12-20",
        },
      ]);
    });

    it("exige conexão prévia com o SUAP", async () => {
      repoMock.findByTeacherId.mockResolvedValue(null);

      await expect(service.listDiarios("teacher-1", 2026, 2)).rejects.toMatchObject(
        { statusCode: 400, code: "SUAP_NOT_CONNECTED" },
      );
    });

    it("pede reconexão quando o refresh token expirou", async () => {
      repoMock.findByTeacherId.mockResolvedValue({
        suapUsername: "202612345",
        refreshTokenEnc: encrypt("refresh-1"),
      });
      clientMock.refresh.mockRejectedValue(new SuapAuthError());

      await expect(service.listDiarios("teacher-1", 2026, 2)).rejects.toMatchObject(
        { statusCode: 409, code: "SUAP_SESSION_EXPIRED" },
      );
    });

    it("atualiza o refresh token quando o SUAP rotaciona", async () => {
      repoMock.findByTeacherId.mockResolvedValue({
        suapUsername: "202612345",
        refreshTokenEnc: encrypt("refresh-1"),
      });
      clientMock.refresh.mockResolvedValue({
        access: "access-2",
        refresh: "refresh-2",
      });
      clientMock.listDiarios.mockResolvedValue([]);

      await service.listDiarios("teacher-1", 2026, 2);

      const stored = repoMock.upsertConnection.mock.calls[0]![1];
      expect(decrypt(stored.refreshTokenEnc)).toBe("refresh-2");
    });
  });

  describe("importClasses", () => {
    beforeEach(() => {
      repoMock.findByTeacherId.mockResolvedValue({
        suapUsername: "202612345",
        refreshTokenEnc: encrypt("refresh-1"),
      });
      clientMock.refresh.mockResolvedValue({ access: "access-2" });
    });

    it("cria e atualiza turmas contabilizando o resultado", async () => {
      clientMock.listDiarios.mockResolvedValue([
        mockDiario,
        { ...mockDiario, id: 102 },
      ]);
      classRepoMock.upsertBySuapDiario
        .mockResolvedValueOnce({ doc: { _id: "c1" }, wasCreated: true })
        .mockResolvedValueOnce({ doc: { _id: "c2" }, wasCreated: false });

      const result = await service.importClasses("teacher-1", 2026, 2);

      expect(result.created).toBe(1);
      expect(result.updated).toBe(1);
      expect(result.classes).toHaveLength(2);
      expect(classRepoMock.upsertBySuapDiario).toHaveBeenNthCalledWith(
        1,
        "teacher-1",
        expect.objectContaining({
          name: "Programação Web - Lab 3",
          suapDiarioId: 101,
          suapAnoLetivo: 2026,
          suapPeriodoLetivo: 2,
          source: "suap",
        }),
      );
      expect(repoMock.touchLastSync).toHaveBeenCalledWith("teacher-1");
    });

    it("filtra pelos diários selecionados", async () => {
      clientMock.listDiarios.mockResolvedValue([
        mockDiario,
        { ...mockDiario, id: 102 },
      ]);
      classRepoMock.upsertBySuapDiario.mockResolvedValue({
        doc: { _id: "c2" },
        wasCreated: true,
      });

      await service.importClasses("teacher-1", 2026, 2, [102]);

      expect(classRepoMock.upsertBySuapDiario).toHaveBeenCalledTimes(1);
      expect(classRepoMock.upsertBySuapDiario).toHaveBeenCalledWith(
        "teacher-1",
        expect.objectContaining({ suapDiarioId: 102 }),
      );
    });

    it("retorna 404 quando nenhum diário é encontrado", async () => {
      clientMock.listDiarios.mockResolvedValue([]);

      await expect(
        service.importClasses("teacher-1", 2026, 2),
      ).rejects.toMatchObject({ statusCode: 404, code: "SUAP_NO_DIARIOS" });
    });
  });

  describe("getStatus / disconnect", () => {
    it("retorna desconectado quando não há vínculo", async () => {
      repoMock.findByTeacherId.mockResolvedValue(null);

      await expect(service.getStatus("teacher-1")).resolves.toEqual({
        connected: false,
        username: null,
        lastSyncAt: null,
      });
    });

    it("retorna conectado com o último sync", async () => {
      const lastSyncAt = new Date("2026-11-01T10:00:00Z");
      repoMock.findByTeacherId.mockResolvedValue({
        suapUsername: "202612345",
        lastSyncAt,
      });

      await expect(service.getStatus("teacher-1")).resolves.toEqual({
        connected: true,
        username: "202612345",
        lastSyncAt,
      });
    });

    it("remove a conexão ao desconectar", async () => {
      await service.disconnect("teacher-1");

      expect(repoMock.deleteByTeacherId).toHaveBeenCalledWith("teacher-1");
    });
  });
});

describe("buildClassName", () => {
  it("usa o componente e o primeiro local de aula", () => {
    expect(buildClassName(mockDiario)).toBe("Programação Web - Lab 3");
  });

  it("cai para o id do diário quando não há local", () => {
    expect(buildClassName({ ...mockDiario, locais_de_aula: [] })).toBe(
      "Programação Web - Diário 101",
    );
  });

  it("trunca nomes muito longos em 50 caracteres", () => {
    const name = buildClassName({
      ...mockDiario,
      componente_curricular: "A".repeat(80),
      locais_de_aula: [],
    });

    expect(name).toHaveLength(50);
  });
});

describe("pickCurrentPeriod", () => {
  it("escolhe o período atual quando existe", () => {
    const now = new Date();
    const ano = now.getFullYear();
    const periodo = now.getMonth() + 1 <= 6 ? 1 : 2;

    const result = pickCurrentPeriod([
      { ano_letivo: ano - 1, periodo_letivo: 1 },
      { ano_letivo: ano, periodo_letivo: periodo },
    ]);

    expect(result).toEqual({ ano_letivo: ano, periodo_letivo: periodo });
  });

  it("cai para o período mais recente", () => {
    expect(
      pickCurrentPeriod([
        { ano_letivo: 2024, periodo_letivo: 2 },
        { ano_letivo: 2025, periodo_letivo: 1 },
      ]),
    ).toEqual({ ano_letivo: 2025, periodo_letivo: 1 });
  });

  it("retorna null sem períodos", () => {
    expect(pickCurrentPeriod([])).toBeNull();
  });
});
