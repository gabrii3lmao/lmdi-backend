import { describe, it, expect, vi, beforeEach } from "vitest";
import { EmailService } from "../../modules/Users/Email.service.js";

const { mockSend } = vi.hoisted(() => ({
  mockSend: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mockSend };
  },
}));

describe("EmailService", () => {
  let service: EmailService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new EmailService();
  });

  it("deve enviar email de verificação com token no link", async () => {
    mockSend.mockResolvedValue({ id: "email-1" });

    await service.sendVerificationEmail("user@test.com", "token-123");

    expect(mockSend).toHaveBeenCalledOnce();
    const callArgs = mockSend.mock.calls[0][0];
    expect(callArgs.to).toBe("user@test.com");
    expect(callArgs.subject).toContain("Verifique seu email");
    expect(callArgs.html).toContain("/verify-email/token-123");
  });

  it("deve enviar email de reset de senha com token no link", async () => {
    mockSend.mockResolvedValue({ id: "email-2" });

    await service.sendPasswordResetEmail("user@test.com", "reset-token-456");

    expect(mockSend).toHaveBeenCalledOnce();
    const callArgs = mockSend.mock.calls[0][0];
    expect(callArgs.to).toBe("user@test.com");
    expect(callArgs.subject).toContain("Recuperação de Senha");
    expect(callArgs.html).toContain("/reset-password/reset-token-456");
  });

  it("deve conter o logo e layout nos htmls", async () => {
    mockSend.mockResolvedValue({ id: "email-3" });

    await service.sendVerificationEmail("a@b.com", "tok");

    const html = mockSend.mock.calls[0][0].html as string;
    expect(html).toContain("LetMeDoIt");
    expect(html).toContain("CORREÇÃO DE PROVAS POR IA");
  });
});
