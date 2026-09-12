import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserController } from "../../modules/Users/User.controller.js";
import type { UserService } from "../../modules/Users/User.service.js";
import type { UserRepository } from "../../modules/Users/User.repository.js";
import type { Request, Response, NextFunction } from "express";
import { HttpException } from "../../config/errorHandler.js";

describe("UserController", () => {
  let mockService: Partial<UserService>;
  let mockRepo: Partial<UserRepository>;
  let controller: UserController;
  let req: Partial<Request & { user?: { id: string }; cookies?: Record<string, string> }>;
  let res: Partial<Response>;
  let next: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockService = {
      register: vi.fn(),
      login: vi.fn(),
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
      googleLogin: vi.fn(),
      refreshAccessToken: vi.fn(),
      verifyEmail: vi.fn(),
      sendVerificationEmail: vi.fn(),
      acceptTerms: vi.fn(),
      getTermsVersion: vi.fn(),
      changePassword: vi.fn(),
    };
    mockRepo = {};
    controller = new UserController(
      mockService as UserService,
      mockRepo as UserRepository,
    );

    req = {
      body: {},
      params: {},
      cookies: {},
      user: { id: "user-1" },
    };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
      cookie: vi.fn(),
      clearCookie: vi.fn(),
    };
    next = vi.fn();
  });

  describe("register", () => {
    it("deve registrar usuário e retornar 201 com mensagem de verificação", async () => {
      req.body = { name: "Prof", email: "prof@test.com", password: "123456", acceptedTerms: true };
      vi.mocked(mockService.register!).mockResolvedValue({
        message: "Conta criada! Verifique seu email antes de fazer login.",
      } as any);

      await controller.register(req as Request, res as Response, next as NextFunction);

      expect(mockService.register).toHaveBeenCalledWith(req.body);
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        message: "Conta criada! Verifique seu email antes de fazer login.",
      });
    });

    it("deve chamar next com erro se registro falhar", async () => {
      req.body = { name: "Prof", email: "prof@test.com", password: "123456", acceptedTerms: true };
      const error = new HttpException("Email already in use", 400);
      vi.mocked(mockService.register!).mockRejectedValue(error);

      await controller.register(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("login", () => {
    it("deve logar e retornar token + setar cookie", async () => {
      req.body = { email: "prof@test.com", password: "123456" };
      const loginResult = {
        accessToken: "at-123",
        refreshToken: "rt-123",
        user: { id: "user-1", name: "Prof", email: "prof@test.com", isVerified: true },
      };
      vi.mocked(mockService.login!).mockResolvedValue(loginResult as any);

      await controller.login(req as Request, res as Response, next as NextFunction);

      expect(res.cookie).toHaveBeenCalledWith("refreshToken", "rt-123", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      expect(res.json).toHaveBeenCalledWith({
        message: "Login bem-sucedido!",
        token: "at-123",
        user: loginResult.user,
      });
    });

    it("deve chamar next com erro se credenciais forem inválidas", async () => {
      req.body = { email: "prof@test.com", password: "wrongpassword" };
      vi.mocked(mockService.login!).mockRejectedValue(
        new HttpException("Invalid credentials", 401),
      );

      await controller.login(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.any(HttpException));
    });
  });

  describe("logout", () => {
    it("deve limpar cookie e retornar mensagem", async () => {
      await controller.logout(req as Request, res as Response);

      expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
      });
      expect(res.json).toHaveBeenCalledWith({
        message: "Logout realizado com sucesso",
      });
    });
  });

  describe("verifyEmail", () => {
    it("deve verificar email e retornar 200", async () => {
      req.params = { token: "valid-token" };
      vi.mocked(mockService.verifyEmail!).mockResolvedValue(undefined);

      await controller.verifyEmail(req as Request, res as Response, next as NextFunction);

      expect(mockService.verifyEmail).toHaveBeenCalledWith("valid-token");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email verificado com sucesso!",
      });
    });

    it("deve chamar next com erro se token for inválido", async () => {
      req.params = { token: "invalid-token" };
      const error = new HttpException("Token inválido ou expirado", 400);
      vi.mocked(mockService.verifyEmail!).mockRejectedValue(error);

      await controller.verifyEmail(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("resendVerification", () => {
    it("deve reenviar email de verificação e retornar 200", async () => {
      req.body = { email: "prof@test.com" };
      vi.mocked(mockService.sendVerificationEmail!).mockResolvedValue(undefined);

      await controller.resendVerification(req as Request, res as Response, next as NextFunction);

      expect(mockService.sendVerificationEmail).toHaveBeenCalledWith("prof@test.com");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email de verificação reenviado!",
      });
    });

    it("deve retornar 400 se email não for fornecido", async () => {
      req.body = {};

      await controller.resendVerification(req as Request, res as Response, next as NextFunction);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ message: "Email é obrigatório" });
    });
  });

  describe("forgotPassword", () => {
    it("deve enviar email e retornar 200", async () => {
      req.body = { email: "prof@test.com" };
      vi.mocked(mockService.forgotPassword!).mockResolvedValue(undefined);

      await controller.forgotPassword(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(mockService.forgotPassword).toHaveBeenCalledWith("prof@test.com");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        message: "Email de recuperação enviado!",
      });
    });
  });

  describe("resetPassword", () => {
    it("deve resetar senha e retornar 200", async () => {
      req.params = { token: "valid-token" };
      req.body = { password: "nova-senha" };
      vi.mocked(mockService.resetPassword!).mockResolvedValue({ _id: "user-1" } as any);

      await controller.resetPassword(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(mockService.resetPassword).toHaveBeenCalledWith("valid-token", "nova-senha");
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe("googleLogin", () => {
    it("deve logar com Google e retornar tokens com isVerified", async () => {
      req.body = { credential: "google-token" };
      vi.mocked(mockService.googleLogin!).mockResolvedValue({
        accessToken: "at-123",
        refreshToken: "rt-123",
        user: { id: "user-1", name: "Prof", email: "prof@test.com", isVerified: true },
      } as any);

      await controller.googleLogin(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(res.cookie).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({
        message: "Login com Google bem-sucedido!",
        token: "at-123",
        user: expect.any(Object),
      });
    });
  });

  describe("refreshToken", () => {
    it("deve renovar token com refreshToken válido", async () => {
      req.cookies = { refreshToken: "rt-123" };
      vi.mocked(mockService.refreshAccessToken!).mockResolvedValue({
        accessToken: "new-at",
        refreshToken: "new-rt",
      });

      await controller.refreshToken(
        req as Request,
        res as Response,
      );

      expect(mockService.refreshAccessToken).toHaveBeenCalledWith("rt-123");
      expect(res.cookie).toHaveBeenCalledWith("refreshToken", "new-rt", expect.any(Object));
      expect(res.json).toHaveBeenCalledWith({ accessToken: "new-at" });
    });

    it("deve retornar 401 se não houver refreshToken no cookie", async () => {
      req.cookies = {};

      await controller.refreshToken(
        req as Request,
        res as Response,
      );

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        message: "Refresh token não fornecido",
      });
    });

    it("deve limpar cookie e retornar 401 se refresh token for inválido", async () => {
      req.cookies = { refreshToken: "bad-token" };
      vi.mocked(mockService.refreshAccessToken!).mockRejectedValue(
        new Error("Invalid token"),
      );

      await controller.refreshToken(
        req as Request,
        res as Response,
      );

      expect(res.clearCookie).toHaveBeenCalledWith("refreshToken", expect.any(Object));
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        message: "Refresh token inválido ou expirado",
      });
    });
  });

  describe("acceptTerms", () => {
    it("deve repassar a versão informada e retornar o aceite", async () => {
      req.body = { version: "v1" };
      vi.mocked(mockService.acceptTerms!).mockResolvedValue({
        acceptedTermsAt: new Date(),
        acceptedTermsVersion: "v1",
        termsVersion: "v1",
      } as any);

      await controller.acceptTerms(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(mockService.acceptTerms).toHaveBeenCalledWith("user-1", "v1");
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ acceptedTermsVersion: "v1" }),
      );
    });

    it("deve chamar next com erro se o aceite falhar", async () => {
      const error = new HttpException("Versão dos termos desatualizada", 409);
      vi.mocked(mockService.acceptTerms!).mockRejectedValue(error);

      await controller.acceptTerms(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getTermsVersion", () => {
    it("deve retornar a versão vigente", () => {
      vi.mocked(mockService.getTermsVersion!).mockReturnValue({ version: "v1" });

      controller.getTermsVersion(req as Request, res as Response);

      expect(res.json).toHaveBeenCalledWith({ version: "v1" });
    });
  });

  describe("changePassword", () => {
    it("deve alterar a senha, limpar o cookie e retornar 200", async () => {
      req.body = { currentPassword: "atual", newPassword: "nova-senha" };
      vi.mocked(mockService.changePassword!).mockResolvedValue(undefined);

      await controller.changePassword(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(mockService.changePassword).toHaveBeenCalledWith(
        "user-1",
        "atual",
        "nova-senha",
      );
      expect(res.clearCookie).toHaveBeenCalledWith(
        "refreshToken",
        expect.any(Object),
      );
      expect(res.json).toHaveBeenCalledWith({
        message: "Senha alterada com sucesso!",
      });
    });

    it("deve chamar next com erro se a senha atual for inválida", async () => {
      req.body = { currentPassword: "errada", newPassword: "nova-senha" };
      const error = new HttpException("Senha atual incorreta", 401);
      vi.mocked(mockService.changePassword!).mockRejectedValue(error);

      await controller.changePassword(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(next).toHaveBeenCalledWith(error);
    });

    it("deve chamar next com erro de validação se os campos forem inválidos", async () => {
      req.body = { currentPassword: "", newPassword: "123" };

      await controller.changePassword(
        req as Request,
        res as Response,
        next as NextFunction,
      );

      expect(mockService.changePassword).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
    });
  });
});
