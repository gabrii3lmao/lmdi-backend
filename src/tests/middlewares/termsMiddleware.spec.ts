import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { mockFindById } = vi.hoisted(() => ({ mockFindById: vi.fn() }));

vi.mock("../../config/container.js", () => ({
  container: { resolve: vi.fn(() => ({ findById: mockFindById })) },
}));

vi.mock("../../modules/Users/User.repository.js", () => ({
  UserRepository: class {},
}));

import termsMiddleware from "../../middlewares/termsMiddleware.js";

function createMocks() {
  const req = { user: { id: "user-1" } } as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("termsMiddleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deve chamar next se o usuário aceitou a versão vigente", async () => {
    const { req, res, next } = createMocks();
    mockFindById.mockResolvedValue({ acceptedTermsVersion: "v1" });

    await termsMiddleware(req, res, next);

    expect(mockFindById).toHaveBeenCalledWith("user-1");
    expect(next).toHaveBeenCalledOnce();
  });

  it("deve retornar 403 se o usuário não aceitou a versão vigente", async () => {
    const { req, res, next } = createMocks();
    mockFindById.mockResolvedValue({ acceptedTermsVersion: undefined });

    await termsMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: "TERMS_NOT_ACCEPTED" }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("deve retornar 404 se o usuário não existir", async () => {
    const { req, res, next } = createMocks();
    mockFindById.mockResolvedValue(null);

    await termsMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(next).not.toHaveBeenCalled();
  });

  it("deve retornar 401 se não houver usuário autenticado", async () => {
    const { req, res, next } = createMocks();
    (req as Request & { user?: { id: string } }).user = undefined;

    await termsMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
