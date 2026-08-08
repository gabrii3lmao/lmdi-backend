import { describe, it, expect, vi, beforeEach } from "vitest";
import { PaymentController } from "../../modules/Payment/Payment.controller.js";
import type { PaymentService } from "../../modules/Payment/Payment.service.js";
import type { Request, Response, NextFunction } from "express";

describe("PaymentController", () => {
  let mockService: Partial<PaymentService>;
  let controller: PaymentController;
  let req: Partial<Request>;
  let res: Partial<Response>;
  let next: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockService = {
      createDonation: vi.fn(),
      getDonation: vi.fn(),
      handleWebhook: vi.fn(),
    };
    controller = new PaymentController(mockService as PaymentService);

    req = {
      body: {},
      params: {},
      headers: {},
    };

    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    next = vi.fn();
  });

  describe("createDonation", () => {
    it("retorna 201 com os dados da doação", async () => {
      req.body = {
        name: "Maria",
        email: "maria@example.com",
        amountCents: 1500,
        recurring: false,
        billingType: "CREDIT_CARD",
      };
      vi.mocked(mockService.createDonation!).mockResolvedValue({
        id: "donation-123",
        paymentUrl: "https://sandbox.asaas.com/payment/pay_123",
        status: "pending",
      } as any);

      await controller.createDonation(req as Request, res as Response, next as NextFunction);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ id: "donation-123" }),
      );
    });

    it("chama next com erro em caso de falha", async () => {
      const error = new Error("asaas down");
      vi.mocked(mockService.createDonation!).mockRejectedValue(error);

      await controller.createDonation(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("getDonation", () => {
    it("retorna 200 com o status da doação", async () => {
      req.params = { donationId: "donation-123" };
      vi.mocked(mockService.getDonation!).mockResolvedValue({ status: "paid" } as any);

      await controller.getDonation(req as Request, res as Response, next as NextFunction);

      expect(mockService.getDonation).toHaveBeenCalledWith("donation-123");
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("chama next com erro se a doação não existir", async () => {
      req.params = { donationId: "donation-123" };
      const error = new Error("Doação não encontrada");
      vi.mocked(mockService.getDonation!).mockRejectedValue(error);

      await controller.getDonation(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(error);
    });
  });

  describe("handleWebhook", () => {
    it("retorna 200 received:true para webhook válido com token", async () => {
      req.headers = { "asaas-access-token": "token_123" };
      req.body = Buffer.from("{}");
      vi.mocked(mockService.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_CONFIRMED",
        chargeId: "pay_123",
        status: "paid",
      });

      await controller.handleWebhook(req as Request, res as Response, next as NextFunction);

      expect(mockService.handleWebhook).toHaveBeenCalledWith(expect.any(Buffer), "token_123");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ received: true });
    });

    it("funciona sem token quando o ASAAS não usa autenticação de webhook", async () => {
      req.body = Buffer.from("{}");
      vi.mocked(mockService.handleWebhook!).mockResolvedValue({
        type: "PAYMENT_CONFIRMED",
        chargeId: "pay_123",
        status: "paid",
      });

      await controller.handleWebhook(req as Request, res as Response, next as NextFunction);

      expect(mockService.handleWebhook).toHaveBeenCalledWith(expect.any(Buffer), undefined);
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("chama next com erro se o provider rejeitar o token", async () => {
      req.headers = { "asaas-access-token": "token_inválido" };
      req.body = Buffer.from("{}");
      vi.mocked(mockService.handleWebhook!).mockRejectedValue(new Error("token inválido"));

      await controller.handleWebhook(req as Request, res as Response, next as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });
  });
});
