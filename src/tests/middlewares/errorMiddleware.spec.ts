import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { HttpException } from "../../config/errorHandler.js";
import errorMiddleware from "../../middlewares/errorMiddleware.js";

function createMocks() {
  const req = {} as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("errorMiddleware", () => {
  it("deve responder com statusCode e message para HttpException", () => {
    const { req, res, next } = createMocks();
    const error = new HttpException("Não encontrado", 404);

    errorMiddleware(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Não encontrado" });
  });

  it("deve responder 500 para Error genérico", () => {
    const { req, res, next } = createMocks();
    const error = new Error("Algo quebrou");

    errorMiddleware(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: "Algo quebrou" });
  });

  it("deve responder 500 para erro desconhecido", () => {
    const { req, res, next } = createMocks();

    errorMiddleware("string error", req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ message: "Internal server error" });
  });
});
