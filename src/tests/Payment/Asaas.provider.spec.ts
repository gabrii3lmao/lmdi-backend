import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { AsaasPaymentProvider } from "../../modules/Payment/providers/asaas.provider.js";
import { HttpException } from "../../config/errorHandler.js";

const ORIGINAL_ENV = { ...process.env };

describe("AsaasPaymentProvider", () => {
  let provider: AsaasPaymentProvider;

  beforeEach(() => {
    process.env.ASAAS_API_KEY = "$aac_test_key";
    provider = new AsaasPaymentProvider();
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.unstubAllGlobals();
  });

  function mockFetchOnce(response: unknown, ok = true, status = 200) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok,
        status,
        json: async () => response,
        text: async () => JSON.stringify(response),
      }),
    );
  }

  describe("createCustomer", () => {
    it("envia o cpfCnpj informado", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ id: "cus_0001" }),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await provider.createCustomer({
        name: "Maria Silva",
        email: "maria@example.com",
        cpfCnpj: "249.715.637-92",
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toContain("/customers");
      expect(JSON.parse(init.body)).toEqual({
        name: "Maria Silva",
        email: "maria@example.com",
        cpfCnpj: "24971563792",
      });
      expect(result).toEqual({ id: "cus_0001" });
    });

    it("lança erro claro quando o cpfCnpj está ausente", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        provider.createCustomer({ name: "Maria", email: "maria@example.com" }),
      ).rejects.toThrow(HttpException);

      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("createCharge", () => {
    it("cria cobrança única em /payments e retorna o paymentUrl", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          id: "pay_123",
          status: "PENDING",
          invoiceUrl: "https://sandbox.asaas.com/invoice/pay_123",
        }),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await provider.createCharge({
        customerId: "cus_0001",
        amountCents: 1500,
        billingType: "CREDIT_CARD",
        description: "Doação para o LetMeDoIt",
        recurring: false,
        successUrl: "https://app.test/doar?pagamento=sucesso",
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe("https://api-sandbox.asaas.com/v3/payments");
      const body = JSON.parse(init.body);
      expect(body.customer).toBe("cus_0001");
      expect(body.billingType).toBe("CREDIT_CARD");
      expect(body.value).toBe(15);
      expect(body.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(body.callback).toEqual({
        successUrl: "https://app.test/doar?pagamento=sucesso",
        autoRedirect: true,
      });

      expect(result).toEqual({
        id: "pay_123",
        status: "pending",
        paymentUrl: "https://sandbox.asaas.com/invoice/pay_123",
      });
    });

    it("cria assinatura mensal e retorna a 1ª cobrança com subscriptionId", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ id: "sub_999", status: "ACTIVE" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              {
                id: "pay_1",
                invoiceUrl: "https://sandbox.asaas.com/invoice/pay_1",
                status: "PENDING",
              },
            ],
          }),
        });
      vi.stubGlobal("fetch", fetchMock);

      const result = await provider.createCharge({
        customerId: "cus_0001",
        amountCents: 3000,
        billingType: "PIX",
        description: "Doação mensal para o LetMeDoIt",
        recurring: true,
      });

      const [subUrl, subInit] = fetchMock.mock.calls[0];
      expect(subUrl).toBe("https://api-sandbox.asaas.com/v3/subscriptions");
      expect(JSON.parse(subInit.body)).toMatchObject({
        customer: "cus_0001",
        billingType: "PIX",
        value: 30,
        cycle: "MONTHLY",
      });

      const [paymentsUrl] = fetchMock.mock.calls[1];
      expect(paymentsUrl).toContain("/payments?subscription=sub_999");

      expect(result).toEqual({
        id: "pay_1",
        status: "pending",
        paymentUrl: "https://sandbox.asaas.com/invoice/pay_1",
        subscriptionId: "sub_999",
      });
    });

    it("lança erro claro quando ASAAS_API_KEY não está configurada", async () => {
      delete process.env.ASAAS_API_KEY;

      await expect(
        provider.createCharge({
          customerId: "cus_0001",
          amountCents: 1500,
          billingType: "PIX",
          description: "Doação",
          recurring: false,
        }),
      ).rejects.toThrow(HttpException);
    });
  });

  describe("getCharge", () => {
    it("mapeia status RECEIVED → paid e converte valor para centavos", async () => {
      mockFetchOnce({
        id: "pay_1",
        status: "RECEIVED",
        billingType: "PIX",
        value: 10.5,
      });

      const result = await provider.getCharge("pay_1");

      expect(result).toEqual({
        id: "pay_1",
        status: "paid",
        billingType: "PIX",
        amountCents: 1050,
      });
    });
  });

  describe("handleWebhook", () => {
    it("normaliza PAYMENT_CONFIRMED → paid", async () => {
      const result = await provider.handleWebhook(
        Buffer.from(JSON.stringify({ event: "PAYMENT_CONFIRMED", payment: { id: "pay_1" } })),
      );

      expect(result).toEqual({ type: "PAYMENT_CONFIRMED", chargeId: "pay_1", status: "paid" });
    });

    it("retorna subscriptionId quando a cobrança pertence a uma assinatura", async () => {
      const result = await provider.handleWebhook(
        Buffer.from(
          JSON.stringify({
            event: "PAYMENT_RECEIVED",
            payment: { id: "pay_1" },
            subscription: { id: "sub_999" },
          }),
        ),
      );

      expect(result.subscriptionId).toBe("sub_999");
    });

    it("valida o token de autenticação quando configurado", async () => {
      process.env.ASAAS_WEBHOOK_AUTH_TOKEN = "segredo-asaas";

      await expect(
        provider.handleWebhook(Buffer.from('{"event":"PAYMENT_CONFIRMED","payment":{"id":"p"}}'), "errado"),
      ).rejects.toThrow(HttpException);

      const ok = await provider.handleWebhook(
        Buffer.from('{"event":"PAYMENT_CONFIRMED","payment":{"id":"p"}}'),
        "segredo-asaas",
      );
      expect(ok.status).toBe("paid");
    });

    it("rejeita payload sem payment", async () => {
      await expect(
        provider.handleWebhook(Buffer.from('{"event":"PAYMENT_CONFIRMED"}')),
      ).rejects.toThrow(HttpException);
    });

    it("retorna status null para eventos não mapeados", async () => {
      const result = await provider.handleWebhook(
        Buffer.from(
          JSON.stringify({ event: "PAYMENT_UPDATED", payment: { id: "pay_1" } }),
        ),
      );

      expect(result.status).toBeNull();
    });

    it("falha fechado em produção quando o token não está configurado", async () => {
      process.env.NODE_ENV = "production";
      delete process.env.ASAAS_WEBHOOK_AUTH_TOKEN;

      await expect(
        provider.handleWebhook(
          Buffer.from('{"event":"PAYMENT_CONFIRMED","payment":{"id":"p"}}'),
        ),
      ).rejects.toThrow(HttpException);
    });

    it("mapeia 401 do ASAAS para 502 (não desloga o usuário)", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: false,
          status: 401,
          text: async () => "invalid access token",
        }),
      );

      await expect(
        provider.createCharge({
          customerId: "cus_0001",
          amountCents: 1500,
          billingType: "PIX",
          description: "Doação",
          recurring: false,
        }),
      ).rejects.toMatchObject({ statusCode: 502 });
    });
  });
});
