import { describe, it, expect, vi, beforeEach } from "vitest";
import { SuapController } from "../../modules/Suap/Suap.controller.js";
import type { SuapService } from "../../modules/Suap/Suap.service.js";
import { HttpException } from "../../config/errorHandler.js";
import type { NextFunction, Request, Response } from "express";

describe("SuapController", () => {
  let controller: SuapController;
  let serviceMock: {
    authenticate: ReturnType<typeof vi.fn>;
    getPeriods: ReturnType<typeof vi.fn>;
    listDiarios: ReturnType<typeof vi.fn>;
    importClasses: ReturnType<typeof vi.fn>;
    getStatus: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };
  let req: Partial<Request & { user?: { id: string } }>;
  let res: Partial<Response>;
  let next: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();

    serviceMock = {
      authenticate: vi.fn(),
      getPeriods: vi.fn(),
      listDiarios: vi.fn(),
      importClasses: vi.fn(),
      getStatus: vi.fn(),
      disconnect: vi.fn(),
    };

    controller = new SuapController(serviceMock as unknown as SuapService);

    req = {
      body: {},
      query: {},
      user: { id: "teacher-1" },
    };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };
    next = vi.fn();
  });

  describe("authenticate", () => {
    it("retorna 200 com períodos e conexão", async () => {
      req.body = { username: "202612345", password: "senha" };
      serviceMock.authenticate.mockResolvedValue({
        connected: true,
        username: "202612345",
        periods: [{ ano_letivo: 2026, periodo_letivo: 2 }],
        currentPeriod: { ano_letivo: 2026, periodo_letivo: 2 },
      });

      await controller.authenticate(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(serviceMock.authenticate).toHaveBeenCalledWith(
        "teacher-1",
        "202612345",
        "senha",
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ connected: true }),
      );
    });

    it("encaminha 401 quando não autenticado", async () => {
      req.user = undefined;

      await controller.authenticate(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(next).toHaveBeenCalledWith(expect.any(HttpException));
      expect(next.mock.calls[0]![0].statusCode).toBe(401);
    });
  });

  describe("listDiarios", () => {
    it("retorna os diários do período", async () => {
      req.query = { ano: 2026, periodo: 2 } as never;
      serviceMock.listDiarios.mockResolvedValue([{ id: 101 }]);

      await controller.listDiarios(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(serviceMock.listDiarios).toHaveBeenCalledWith("teacher-1", 2026, 2);
      expect(res.json).toHaveBeenCalledWith({ diarios: [{ id: 101 }] });
    });
  });

  describe("importClasses", () => {
    it("retorna o resumo da importação", async () => {
      req.body = { ano: 2026, periodo: 2, diarioIds: [101] };
      serviceMock.importClasses.mockResolvedValue({
        created: 1,
        updated: 0,
        classes: [{ _id: "c1" }],
      });

      await controller.importClasses(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(serviceMock.importClasses).toHaveBeenCalledWith(
        "teacher-1",
        2026,
        2,
        [101],
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ created: 1, updated: 0 }),
      );
    });
  });

  describe("getStatus", () => {
    it("retorna o status da conexão", async () => {
      serviceMock.getStatus.mockResolvedValue({
        connected: false,
        username: null,
        lastSyncAt: null,
      });

      await controller.getStatus(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        connected: false,
        username: null,
        lastSyncAt: null,
      });
    });
  });

  describe("disconnect", () => {
    it("remove a conexão e responde 200", async () => {
      serviceMock.disconnect.mockResolvedValue(undefined);

      await controller.disconnect(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(serviceMock.disconnect).toHaveBeenCalledWith("teacher-1");
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });
});
