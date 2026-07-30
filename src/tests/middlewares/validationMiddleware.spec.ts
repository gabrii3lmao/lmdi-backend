import { describe, it, expect, vi } from "vitest";
import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { validate } from "../../middlewares/validationMiddleware.js";

const testSchema = z.object({
  name: z.string().min(3),
  age: z.number().positive(),
});

function createMocks(body = {}, params = {}, query = {}) {
  const req = { body, params, query } as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("validate middleware", () => {
  it("deve passar se body for válido e substituir req.body", () => {
    const validData = { name: "João", age: 25 };
    const { req, res, next } = createMocks(validData);

    validate(testSchema)(req, res, next);

    expect(req.body).toEqual(validData);
    expect(next).toHaveBeenCalledOnce();
  });

  it("deve retornar 400 se body for inválido", () => {
    const invalidData = { name: "ab", age: -1 };
    const { req, res, next } = createMocks(invalidData);

    validate(testSchema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      message: "Validation Failed",
      errors: expect.any(Array),
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("deve validar params quando target = 'params'", () => {
    const { req, res, next } = createMocks({}, { id: "abc" });
    const paramsSchema = z.object({ id: z.string() });

    validate(paramsSchema, "params")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("deve validar query quando target = 'query'", () => {
    const { req, res, next } = createMocks({}, {}, { page: "1" });
    const querySchema = z.object({ page: z.coerce.number() });

    validate(querySchema, "query")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });
});
