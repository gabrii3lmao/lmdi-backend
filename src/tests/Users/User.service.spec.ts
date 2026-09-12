import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserService } from "../../modules/Users/User.service.js";
import type { UserRepository } from "../../modules/Users/User.repository.js";
import { HttpException } from "../../config/errorHandler.js";
import type { EmailService } from "../../modules/Users/Email.service.js";
import type { DeleteUserDataService } from "../../modules/Users/DeleteUserData.service.js";
import type { OAuth2Client } from "google-auth-library";

const { mockVerifyIdToken } = vi.hoisted(() => ({
  mockVerifyIdToken: vi.fn(),
}));

import generateToken, { verifyRefreshToken } from "../../config/jwtService.js";

vi.mock("../../config/jwtService.js", () => ({
  default: vi.fn(),
  verifyRefreshToken: vi.fn(),
}));

describe("UserService", () => {
  let userRepoMock: Partial<UserRepository>;
  let emailServiceMock: Partial<EmailService>;
  let deleteUserDataMock: Partial<DeleteUserDataService>;
  let googleClientMock: Partial<OAuth2Client>;
  let service: UserService;

  const mockUser = {
    _id: "user-1",
    name: "Professor",
    email: "prof@test.com",
    password: "hashed-password",
    refreshToken: null,
    isVerified: false,
    isValidPassword: vi.fn(),
  };

  const mockTokens = {
    accessToken: "access-token-123",
    refreshToken: "refresh-token-123",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(generateToken).mockReturnValue(mockTokens);

    userRepoMock = {
      create: vi.fn(),
      findByEmail: vi.fn(),
      findById: vi.fn(),
      updateRefreshToken: vi.fn(),
      setPasswordResetToken: vi.fn(),
      resetPasswordByToken: vi.fn(),
      findByEmailVerificationToken: vi.fn(),
      markAsVerified: vi.fn(),
      setVerificationToken: vi.fn(),
      setAcceptedTerms: vi.fn(),
    };

    emailServiceMock = {
      sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
      sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
    };

    deleteUserDataMock = {
      execute: vi.fn().mockResolvedValue(undefined),
    };

    googleClientMock = {
      verifyIdToken: mockVerifyIdToken,
    };

    service = new UserService(
      userRepoMock as UserRepository,
      emailServiceMock as EmailService,
      deleteUserDataMock as DeleteUserDataService,
      googleClientMock as OAuth2Client,
    );
  });

  describe("register", () => {
    const registerData = {
      name: "Novo Prof",
      email: "novo@test.com",
      password: "123456",
    };

    it("deve registrar um novo usuário e retornar mensagem de verificação", async () => {
      const createdUser = { ...mockUser, email: "novo@test.com" };
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(null);
      vi.mocked(userRepoMock.create!).mockResolvedValue(createdUser as any);

      const result = await service.register(registerData);

      expect(userRepoMock.findByEmail).toHaveBeenCalledWith("novo@test.com");
      expect(userRepoMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ...registerData,
          acceptedTermsAt: expect.any(Date),
          acceptedTermsVersion: "v1",
        }),
      );
      expect(userRepoMock.setVerificationToken).toHaveBeenCalledWith(
        "novo@test.com",
        expect.any(String),
        expect.any(Date),
      );
      expect(result).toEqual({
        message: "Conta criada! Verifique seu email antes de fazer login.",
      });
    });

    it("deve lançar HttpException 400 se email já estiver em uso", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(mockUser as any);

      await expect(service.register(registerData)).rejects.toThrow(HttpException);
      await expect(service.register(registerData)).rejects.toMatchObject({
        statusCode: 400,
        message: "Email already in use",
      });
      expect(userRepoMock.create).not.toHaveBeenCalled();
    });
  });

  describe("login", () => {
    const loginData = { email: "prof@test.com", password: "123456" };

    it("deve realizar login com sucesso e retornar isVerified", async () => {
      const user = {
        ...mockUser,
        isValidPassword: vi.fn().mockResolvedValue(true),
      };
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(user as any);

      const result = await service.login(loginData);

      expect(userRepoMock.findByEmail).toHaveBeenCalledWith("prof@test.com");
      expect(user.isValidPassword).toHaveBeenCalledWith("123456");
      expect(generateToken).toHaveBeenCalledWith({
        id: "user-1",
        email: "prof@test.com",
      });
      expect(userRepoMock.updateRefreshToken).toHaveBeenCalledWith(
        "user-1",
        "refresh-token-123",
      );
      expect(result.accessToken).toBe("access-token-123");
      expect(result.user.email).toBe("prof@test.com");
      expect(result.user.isVerified).toBe(false);
    });

    it("deve lançar HttpException 401 se usuário não existir", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(null);

      await expect(service.login(loginData)).rejects.toMatchObject({
        statusCode: 401,
      });
    });

    it("deve lançar HttpException 401 se senha for inválida", async () => {
      const user = {
        ...mockUser,
        isValidPassword: vi.fn().mockResolvedValue(false),
      };
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(user as any);

      await expect(service.login(loginData)).rejects.toMatchObject({
        statusCode: 401,
      });
    });
  });

  describe("verifyEmail", () => {
    it("deve verificar o email com token válido", async () => {
      vi.mocked(userRepoMock.findByEmailVerificationToken!).mockResolvedValue(mockUser as any);

      await service.verifyEmail("valid-token");

      expect(userRepoMock.findByEmailVerificationToken).toHaveBeenCalledWith("valid-token");
      expect(userRepoMock.markAsVerified).toHaveBeenCalledWith("user-1");
    });

    it("deve lançar HttpException 400 se token for inválido", async () => {
      vi.mocked(userRepoMock.findByEmailVerificationToken!).mockResolvedValue(null);

      await expect(
        service.verifyEmail("invalid-token"),
      ).rejects.toMatchObject({ statusCode: 400, message: "Token inválido ou expirado" });
    });
  });

  describe("sendVerificationEmail", () => {
    it("deve gerar novo token e enviar email", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue({
        ...mockUser,
        isVerified: false,
      } as any);

      await service.sendVerificationEmail("prof@test.com");

      expect(userRepoMock.setVerificationToken).toHaveBeenCalledWith(
        "prof@test.com",
        expect.any(String),
        expect.any(Date),
      );
    });

    it("deve lançar HttpException 404 se email não existir", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(null);

      await expect(
        service.sendVerificationEmail("notfound@test.com"),
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it("deve lançar HttpException 400 se email já for verificado", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue({
        ...mockUser,
        isVerified: true,
      } as any);

      await expect(
        service.sendVerificationEmail("verified@test.com"),
      ).rejects.toMatchObject({ statusCode: 400, message: "Email já verificado" });
    });
  });

  describe("forgotPassword", () => {
    it("deve criar token de reset e enviar email", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(mockUser as any);
      vi.mocked(userRepoMock.setPasswordResetToken!).mockResolvedValue(mockUser as any);

      await service.forgotPassword("prof@test.com");

      expect(userRepoMock.setPasswordResetToken).toHaveBeenCalledWith(
        "prof@test.com",
        expect.any(String),
        expect.any(Number),
      );
    });

    it("deve lançar HttpException 404 se email não existir", async () => {
      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(null);

      await expect(
        service.forgotPassword("notfound@test.com"),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe("resetPassword", () => {
    it("deve redefinir senha com token válido", async () => {
      vi.mocked(userRepoMock.resetPasswordByToken!).mockResolvedValue(mockUser as any);

      const result = await service.resetPassword("valid-token", "nova-senha");

      expect(userRepoMock.resetPasswordByToken).toHaveBeenCalledWith(
        "valid-token",
        "nova-senha",
      );
      expect(result).toEqual(mockUser);
    });

    it("deve lançar HttpException 400 se token for inválido", async () => {
      vi.mocked(userRepoMock.resetPasswordByToken!).mockResolvedValue(null);

      await expect(
        service.resetPassword("invalid-token", "nova-senha"),
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  describe("refreshAccessToken", () => {
    it("deve renovar os tokens com sucesso", async () => {
      vi.mocked(verifyRefreshToken).mockReturnValue({
        id: "user-1",
        email: "prof@test.com",
      } as any);

      const user = { ...mockUser, refreshToken: "refresh-token-123" };
      vi.mocked(userRepoMock.findById!).mockResolvedValue(user as any);

      const result = await service.refreshAccessToken("refresh-token-123");

      expect(verifyRefreshToken).toHaveBeenCalledWith("refresh-token-123");
      expect(userRepoMock.findById).toHaveBeenCalledWith("user-1");
      expect(generateToken).toHaveBeenCalled();
      expect(userRepoMock.updateRefreshToken).toHaveBeenCalledWith(
        "user-1",
        "refresh-token-123",
      );
      expect(result.accessToken).toBe("access-token-123");
    });

    it("deve lançar HttpException 401 se user não existir", async () => {
      vi.mocked(verifyRefreshToken).mockReturnValue({ id: "user-1" } as any);
      vi.mocked(userRepoMock.findById!).mockResolvedValue(null);

      await expect(
        service.refreshAccessToken("some-token"),
      ).rejects.toMatchObject({ statusCode: 401 });
    });

    it("deve lançar HttpException 401 se refresh token não corresponder", async () => {
      vi.mocked(verifyRefreshToken).mockReturnValue({ id: "user-1" } as any);
      const user = { ...mockUser, refreshToken: "different-token" };
      vi.mocked(userRepoMock.findById!).mockResolvedValue(user as any);

      await expect(
        service.refreshAccessToken("some-token"),
      ).rejects.toMatchObject({ statusCode: 401 });
    });
  });

  describe("googleLogin", () => {
    beforeEach(() => {
      mockVerifyIdToken.mockReset();
    });

    it("deve logar usuário existente com Google", async () => {
      mockVerifyIdToken.mockResolvedValue({
        getPayload: () => ({
          email: "prof@test.com",
          name: "Professor Silva",
          sub: "google-123",
        }),
      });

      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(mockUser as any);

      const result = await service.googleLogin("google-id-token");

      expect(userRepoMock.findByEmail).toHaveBeenCalledWith("prof@test.com");
      expect(userRepoMock.create).not.toHaveBeenCalled();
      expect(result.user.email).toBe("prof@test.com");
      expect(result.user.isVerified).toBe(true);
    });

    it("deve criar novo usuário se não existir no Google login", async () => {
      mockVerifyIdToken.mockResolvedValue({
        getPayload: () => ({
          email: "novo@google.com",
          name: "Novo Usuário",
          sub: "google-456",
        }),
      });

      vi.mocked(userRepoMock.findByEmail!).mockResolvedValue(null);
      vi.mocked(userRepoMock.create!).mockResolvedValue({
        ...mockUser,
        email: "novo@google.com",
      } as any);

      const result = await service.googleLogin("google-id-token");

      expect(userRepoMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: "novo@google.com",
          name: "Novo",
          isVerified: true,
        }),
      );
      expect(result.user.email).toBe("novo@google.com");
      expect(result.user.isVerified).toBe(true);
    });

    it("deve lançar HttpException 401 se payload do Google for inválido", async () => {
      mockVerifyIdToken.mockResolvedValue({
        getPayload: () => null,
      });

      await expect(
        service.googleLogin("bad-token"),
      ).rejects.toMatchObject({ statusCode: 401 });
    });
  });

  describe("acceptTerms", () => {
    it("deve registrar o aceite da versão vigente", async () => {
      const user = {
        ...mockUser,
        acceptedTermsAt: new Date(),
        acceptedTermsVersion: "v1",
      };
      vi.mocked(userRepoMock.setAcceptedTerms!).mockResolvedValue(user as any);

      const result = await service.acceptTerms("user-1");

      expect(userRepoMock.setAcceptedTerms).toHaveBeenCalledWith("user-1", "v1");
      expect(result.acceptedTermsVersion).toBe("v1");
      expect(result.termsVersion).toBe("v1");
    });

    it("deve lançar HttpException 409 se a versão informada for divergente", async () => {
      await expect(service.acceptTerms("user-1", "v0")).rejects.toMatchObject({
        statusCode: 409,
      });
      expect(userRepoMock.setAcceptedTerms).not.toHaveBeenCalled();
    });

    it("deve lançar HttpException 404 se usuário não existir", async () => {
      vi.mocked(userRepoMock.setAcceptedTerms!).mockResolvedValue(null);

      await expect(service.acceptTerms("user-1")).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe("getTermsVersion", () => {
    it("deve retornar a versão vigente dos termos", () => {
      expect(service.getTermsVersion()).toEqual({ version: "v1" });
    });
  });

  describe("changePassword", () => {
    it("deve alterar a senha quando a senha atual for válida", async () => {
      const save = vi.fn().mockResolvedValue(undefined);
      const user = {
        ...mockUser,
        isValidPassword: vi.fn().mockResolvedValue(true),
        save,
        refreshToken: "refresh-token-123",
      };
      vi.mocked(userRepoMock.findById!).mockResolvedValue(user as any);

      await service.changePassword("user-1", "senha-atual", "nova-senha");

      expect(user.isValidPassword).toHaveBeenCalledWith("senha-atual");
      expect(user.password).toBe("nova-senha");
      expect(user.refreshToken).toBeUndefined();
      expect(save).toHaveBeenCalled();
    });

    it("deve lançar HttpException 401 se a senha atual for incorreta", async () => {
      const save = vi.fn();
      const user = {
        ...mockUser,
        isValidPassword: vi.fn().mockResolvedValue(false),
        save,
      };
      vi.mocked(userRepoMock.findById!).mockResolvedValue(user as any);

      await expect(
        service.changePassword("user-1", "senha-errada", "nova-senha"),
      ).rejects.toMatchObject({ statusCode: 401 });
      expect(save).not.toHaveBeenCalled();
    });

    it("deve lançar HttpException 404 se o usuário não existir", async () => {
      vi.mocked(userRepoMock.findById!).mockResolvedValue(null);

      await expect(
        service.changePassword("user-1", "atual", "nova"),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
