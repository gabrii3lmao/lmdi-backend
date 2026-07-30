import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response, NextFunction } from "express";

const { mockVerifyAccessToken } = vi.hoisted(() => ({
  mockVerifyAccessToken: vi.fn(),
}));

vi.mock("../../config/jwtService.js", () => ({
  verifyAccessToken: mockVerifyAccessToken,
}));

import authMiddleware from "../../middlewares/authMiddleware.js";

function createMocks() {
  const req = { cookies: {}, headers: {} } as unknown as Request;
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;
  return { req, res, next };
}

describe("authMiddleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deve passar se token for válido no cookie", () => {
    const { req, res, next } = createMocks();
    req.cookies = { token: "valid-token" };
    mockVerifyAccessToken.mockReturnValue({ id: "user-1", email: "a@b.com" });

    authMiddleware(req, res, next);

    expect(req.user?.id).toBe("user-1");
    expect(next).toHaveBeenCalledOnce();
  });

  it("deve passar se token for válido no header Authorization", () => {
    const { req, res, next } = createMocks();
    req.headers = { authorization: "Bearer header-token" };
    mockVerifyAccessToken.mockReturnValue({ id: "user-2", email: "c@d.com" });

    authMiddleware(req, res, next);

    expect(req.user?.id).toBe("user-2");
    expect(next).toHaveBeenCalledOnce();
  });

  it("deve retornar 401 se nenhum token for fornecido", () => {
    const { req, res, next } = createMocks();

    authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Acesso negado. Nenhum token fornecido",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("deve retornar 401 se token for inválido", () => {
    const { req, res, next } = createMocks();
    req.headers = { authorization: "Bearer bad-token" };
    mockVerifyAccessToken.mockImplementation(() => {
      throw new Error("jwt malformed");
    });

    authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      message: "Token inválido ou expirado.",
    });
    expect(next).not.toHaveBeenCalled();
  });
});
