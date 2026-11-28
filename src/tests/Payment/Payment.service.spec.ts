import { describe, it, expect, vi, beforeEach } from "vitest";
import { PaymentService } from "../../modules/Payment/Payment.service.js";
import type { DonationRepository } from "../../modules/Payment/Donation.repository.js";
import type { IPaymentProvider } from "../../modules/Payment/providers/paymentProvider.interface.js";
import { HttpException } from "../../config/errorHandler.js";

function makeDonation(overrides: Record<string, unknown> = {}) {
  return {
    _id: { toString: () => "donation-123" },
    customerName: "Maria Silva",
    customerEmail: "maria@example.com",
    amountCents: 1500,
    currency: "BRL",
    billingType: "CREDIT_CARD",
    recurring: false,
    status: "pending",
    providerCustomerId: "cus_0001",
    providerChargeId: "pay_123",
    expiresAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("PaymentService", () => {
  let repoMock: Partial<DonationRepository>;
  let providerMock: Partial<IPaymentProvider>;
  let service: PaymentService;

  beforeEach(() => {
    vi.clearAllMocks();

    repoMock = {
      create: vi.fn(),
      findById: vi.fn(),
      findByPublicId: vi.fn(),
      findByProviderChargeId: vi.fn(),
      findByProviderSubscriptionId: vi.fn(),
      updateStatus: vi.fn(),
      updateSubscriptionId: vi.fn(),
    };

    providerMock = {
      createCustomer: vi.fn(),
      createCharge: vi.fn(),
      getCharge: vi.fn(),
      handleWebhook: vi.fn(),
    };

    service = new PaymentService(
      repoMock as DonationRepository,
      providerMock as IPaymentProvider,
    );
  });

  describe("createDonation", () => {
    it("cria cliente + cobrança no ASAAS e persiste a doação", async () => {
      process.env.ASAAS_CALLBACK_SUCCESS_URL = "https://app.test/doar?pagamento=sucesso";
      vi.mocked(providerMock.createCustomer!).mockResolvedValue({ id: "cus_123" });
      vi.mocked(providerMock.createCharge!).mockResolvedValue({
        id: "pay_123",
        status: "pending",
        paymentUrl: "https://sandbox.asaas.com/payment/pay_123",
      });
      vi.mocked(repoMock.create!).mockResolvedValue(makeDonation() as any);

      const result = await service.createDonation({
        name: "Maria Silva",
        email: "maria@example.com",
        amountCents: 1500,
        recurring: false,
        billingType: "CREDIT_CARD",
        cpfCnpj: "249.715.637-92",
      });

      expect(providerMock.createCustomer).toHaveBeenCalledWith({
        name: "Maria Silva",
        email: "maria@example.com",
        cpfCnpj: "249.715.637-92",
      });
      expect(providerMock.createCharge).toHaveBeenCalledWith({
        customerId: "cus_123",
        amountCents: 1500,
        billingType: "CREDIT_CARD",
        description: expect.any(String),
        recurring: false,
        successUrl: "https://app.test/doar?pagamento=sucesso",
      });
      expect(repoMock.create).toHaveBeenCalledWith(
        expect.objectContaining({
          publicId: expect.stringMatching(/^[0-9a-f]{32}$/),
          providerCustomerId: "cus_123",
          providerChargeId: "pay_123",
          status: "pending",
          amountCents: 1500,
        }),
      );
      expect(result).toMatchObject({
        id: "donation-123",
        paymentUrl: "https://sandbox.asaas.com/payment/pay_123",
        status: "pending",
      });
    });

    it("não envia successUrl quando ASAAS_CALLBACK_SUCCESS_URL não está definida", async () => {
      delete process.env.ASAAS_CALLBACK_SUCCESS_URL;
      vi.mocked(providerMock.createCustomer!).mockResolvedValue({ id: "cus_123" });
      vi.mocked(providerMock.createCharge!).mockResolvedValue({
        id: "pay_123",
        status: "pending",
        paymentUrl: "https://sandbox.asaas.com/payment/pay_123",
      });
      vi.mocked(repoMock.create!).mockResolvedValue(makeDonation() as any);

      await service.createDonation({
        name: "Maria",
        email: "maria@example.com",
        amountCents: 1500,
        recurring: false,
        billingType: "PIX",
        cpfCnpj: "249.715.637-92",
      });

      expect(providerMock.createCharge).toHaveBeenCalledWith(
        expect.objectContaining({ successUrl: undefined }),
      );
    });

    it("propaga erro do provedor", async () => {
      vi.mocked(providerMock.createCustomer!).mockRejectedValue(
        new HttpException("ASAAS API 500", 500),
      );

      await expect(
        service.createDonation({
          name: "Maria",
          email: "maria@example.com",
          amountCents: 1500,
          recurring: false,
          billingType: "CREDIT_CARD",
          cpfCnpj: "249.715.637-92",
        }),
      ).rejects.toThrow(HttpException);
    });
  });

  describe("getDonation", () => {
    it("consulta status real no provedor e atualiza o registro local", async () => {
      vi.mocked(repoMock.findById!).mockResolvedValue(makeDonation() as any);
      vi.mocked(providerMock.getCharge!).mockResolvedValue({
        id: "pay_123",
        status: "paid",
        billingType: "CREDIT_CARD",
        amountCents: 1500,
      });

      const result = await service.getDonation("donation-123");

      expect(providerMock.getCharge).toHaveBeenCalledWith("pay_123");
      expect(repoMock.updateStatus).toHaveBeenCalledWith("donation-123", "paid");
      expect(result.status).toBe("paid");
    });

    it("mantém o status local se o provedor falhar", async () => {
      vi.mocked(repoMock.findById!).mockResolvedValue(makeDonation() as any);
      vi.mocked(providerMock.getCharge!).mockRejectedValue(new Error("asaas down"));

      const result = await service.getDonation("donation-123");

      expect(result.status).toBe("pending");
      expect(repoMock.updateStatus).not.toHaveBeenCalled();
    });

    it("lança 404 se a doação não existir", async () => {
      vi.mocked(repoMock.findById!).mockResolvedValue(null);

      await expect(service.getDonation("nada")).rejects.toThrow(HttpException);
    });

    it("consulta pelo publicId quando o id tem 32 caracteres", async () => {
      const publicId = "a".repeat(32);
      vi.mocked(repoMock.findByPublicId!).mockResolvedValue(
        makeDonation({ publicId }) as any,
      );

      const result = await service.getDonation(publicId);

      expect(repoMock.findByPublicId).toHaveBeenCalledWith(publicId);
      expect(repoMock.findById).not.toHaveBeenCalled();
      expect(result.id).toBe(publicId);
    });

    it("não expõe o ObjectId no id público", async () => {
      vi.mocked(repoMock.findByPublicId!).mockResolvedValue(
        makeDonation({ publicId: "b".repeat(32) }) as any,
      );

      const result = await service.getDonation("b".repeat(32));

      expect(result.id).toBe("b".repeat(32));
      expect(result.id).not.toBe("donation-123");
    });
  });

  describe("handleWebhook", () => {
    it("localiza por providerChargeId e atualiza o status", async () => {
      vi.mocked(providerMock.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_CONFIRMED",
        chargeId: "pay_123",
        status: "paid",
      });
      vi.mocked(repoMock.findByProviderChargeId!).mockResolvedValue(makeDonation() as any);

      const result = await service.handleWebhook(Buffer.from("{}"), "token");

      expect(repoMock.findByProviderChargeId).toHaveBeenCalledWith("pay_123");
      expect(repoMock.updateStatus).toHaveBeenCalledWith("donation-123", "paid");
      expect(result.status).toBe("paid");
    });

    it("localiza por providerSubscriptionId em cobranças recorrentes e guarda o id da assinatura", async () => {
      vi.mocked(providerMock.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_RECEIVED",
        chargeId: "pay_123",
        subscriptionId: "sub_999",
        status: "paid",
      });
      vi.mocked(repoMock.findByProviderSubscriptionId!).mockResolvedValue(makeDonation() as any);

      await service.handleWebhook(Buffer.from("{}"), "token");

      expect(repoMock.findByProviderSubscriptionId).toHaveBeenCalledWith("sub_999");
      expect(repoMock.updateStatus).toHaveBeenCalledWith("donation-123", "paid");
      expect(repoMock.updateSubscriptionId).toHaveBeenCalledWith("donation-123", "sub_999");
    });

    it("ignora eventos sem doação correspondente", async () => {
      vi.mocked(providerMock.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_CONFIRMED",
        chargeId: "pay_inexistente",
        status: "paid",
      });
      vi.mocked(repoMock.findByProviderChargeId!).mockResolvedValue(null);

      const result = await service.handleWebhook(Buffer.from("{}"), "token");

      expect(repoMock.updateStatus).not.toHaveBeenCalled();
      expect(result.chargeId).toBe("pay_inexistente");
    });

    it("ignora eventos não mapeados sem tocar no status da doação", async () => {
      vi.mocked(providerMock.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_UPDATED",
        chargeId: "pay_123",
        status: null,
      });

      const result = await service.handleWebhook(Buffer.from("{}"), "token");

      expect(repoMock.findByProviderChargeId).not.toHaveBeenCalled();
      expect(repoMock.updateStatus).not.toHaveBeenCalled();
      expect(result.status).toBeNull();
    });
  });
});
