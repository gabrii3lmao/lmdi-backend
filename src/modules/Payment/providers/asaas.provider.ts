import crypto from "node:crypto";
import { HttpException } from "../../../config/errorHandler.js";
import type { BillingType } from "../dto/payment.dto.js";
import type {
  ChargeStatus,
  CreateChargeInput,
  CreateChargeResult,
  CreateCustomerInput,
  GetChargeResult,
  IPaymentProvider,
  WebhookEvent,
} from "./paymentProvider.interface.js";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  INTEGRAÇÃO REAL COM A API DO ASAAS (AMBIENTE SANDBOX)
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  Provider ativo de pagamento da página de doação. Chama diretamente a API
 *  do ASAAS no ambiente Sandbox (https://sandbox.asaas.com/api/v3) — o mesmo
 *  fluxo vale para produção trocando apenas a base URL.
 *
 *  Configuração (ver `.env.example`):
 *    ASAAS_API_KEY            → chave da API (sandbox começa com `$aac_...`)
 *    ASAAS_BASE_URL           → opcional; default sandbox
 *    ASAAS_WEBHOOK_AUTH_TOKEN → opcional; token configurado no painel do ASAAS
 *    ASAAS_CALLBACK_SUCCESS_URL → OPCIONAL; só defina se o domínio estiver
 *                               cadastrado em Minha Conta → Informações do
 *                               ASAAS. Sem ela, o callback não é enviado e o
 *                               status é acompanhado por polling.
 *
 *  O app boota mesmo sem chave — o erro claro só aparece ao criar a cobrança.
 *
 *  ─────────────────────────── DOCUMENTAÇÃO DA API ──────────────────────────
 *  Base (sandbox):  https://sandbox.asaas.com/api/v3
 *  Base (produção): https://api.asaas.com/v3
 *  Autenticação: header `access_token: <ASAAS_API_KEY>`
 *
 *  Criar cliente:    POST /v3/customers   { name, email, cpfCnpj } → { id }
 *  Criar cobrança:   POST /v3/payments    { customer, billingType, value,
 *                        dueDate (YYYY-MM-DD), description, callback }
 *                    billingType: BOLETO | CREDIT_CARD | PIX | UNDEFINED
 *                    value em decimal BRL (ex.: 15.00)
 *                    → { id, status, invoiceUrl, bankSlipUrl, pixQrCode,
 *                        pixCopiaECola, ... }
 *  Assinatura (rec.): POST /v3/subscriptions { customer, billingType, value,
 *                        nextDueDate, cycle: "MONTHLY", description }
 *                    → { id, status } — a 1ª cobrança (com invoiceUrl) é
 *                    buscada em GET /v3/payments?subscription=<id>
 *  Consultar cobrança: GET /v3/payments/:id → { id, status, value, ... }
 *
 *  Status do ASAAS: PENDING, RECEIVED, CONFIRMED, OVERDUE, REFUNDED,
 *                   CANCELLED, FAILED
 *  Webhook: o ASAAS envia POST com { event, payment, subscription? } e, se um
 *  token de autenticação for configurado, exige o header `asaas-access-token`.
 *  Ver https://docs.asaas.com/docs/payment-events
 * ═══════════════════════════════════════════════════════════════════════════
 */

export class AsaasPaymentProvider implements IPaymentProvider {
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl =
      process.env.ASAAS_BASE_URL?.replace(/\/$/, "") ||
      "https://api-sandbox.asaas.com/v3";
  }

  private get apiKey(): string {
    const apiKey = process.env.ASAAS_API_KEY;
    if (!apiKey) {
      throw new HttpException(
        "ASAAS não configurado: defina ASAAS_API_KEY no .env (chave do sandbox, ex.: $aac_...). Veja .env.example.",
        503,
      );
    }
    return apiKey;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        access_token: this.apiKey,
        ...(init?.headers ?? {}),
      },
    });

    if (!res.ok) {
      const body = await res.text();
      const isProduction = process.env.NODE_ENV === "production";

      // Evita logar/repassar o corpo do ASAAS em produção: ele pode ecoar
      // dados pessoais (CPF/CNPJ) enviados na requisição.
      console.error(
        isProduction
          ? `[ASAAS] request failed with status ${res.status}`
          : `[ASAAS] ${res.status}: ${body}`,
      );

      throw new HttpException(
        isProduction
          ? "Não foi possível processar o pagamento. Verifique os dados e tente novamente."
          : `ASAAS API ${res.status}: ${body || "erro desconhecido"}`,
        // 401/403 do ASAAS são falhas da nossa credencial, não da sessão do
        // usuário: devolver 401 faria o front tentar refresh e deslogar.
        res.status === 401 || res.status === 403 || res.status >= 500
          ? 502
          : res.status,
      );
    }

    return (await res.json()) as T;
  }

  async createCustomer({ name, email, cpfCnpj }: CreateCustomerInput): Promise<{ id: string }> {
    // O ASAAS exige cpfCnpj (ou companyName) para clientes PF. O formulário
    // envia CPF/CNPJ obrigatório — aqui só normalizamos os dígitos.
    const document = cpfCnpj?.replace(/\D/g, "");
    if (!document) {
      throw new HttpException(
        "CPF/CNPJ é obrigatório para criar a doação. Informe no formulário.",
        400,
      );
    }
    const customer = await this.request<{ id: string }>("/customers", {
      method: "POST",
      body: JSON.stringify({
        name,
        email,
        cpfCnpj: document,
      }),
    });
    return { id: customer.id };
  }

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const value = +(input.amountCents / 100).toFixed(2);
    const dueDate = this.dueDate();

    if (input.recurring) {
      return this.createSubscription(input, value);
    }

    // Cobrança única → POST /v3/payments. O `callback.successUrl` é opcional
    // (opt-in via ASAAS_CALLBACK_SUCCESS_URL): só é enviado se o domínio estiver
    // cadastrado em Minha Conta → Informações do ASAAS, senão a criação falha
    // com 400. Sem callback, o status é acompanhado pelo polling do front.
    const payment = await this.request<{ id: string; status: string; invoiceUrl?: string }>(
      "/payments",
      {
        method: "POST",
        body: JSON.stringify({
          customer: input.customerId,
          billingType: input.billingType,
          value,
          dueDate,
          description: input.description,
          ...(input.successUrl
            ? { callback: { successUrl: input.successUrl, autoRedirect: true } }
            : {}),
        }),
      },
    );

    return {
      id: payment.id,
      status: this.mapAsaasStatus(payment.status),
      paymentUrl: payment.invoiceUrl,
    };
  }

  async getCharge(id: string): Promise<GetChargeResult> {
    const payment = await this.request<{
      id: string;
      status: string;
      billingType: BillingType;
      value: number;
    }>(`/payments/${id}`);

    return {
      id: payment.id,
      status: this.mapAsaasStatus(payment.status),
      billingType: payment.billingType,
      amountCents: Math.round(payment.value * 100),
    };
  }

  async handleWebhook(rawBody: Buffer, token?: string): Promise<WebhookEvent> {
    const authToken = process.env.ASAAS_WEBHOOK_AUTH_TOKEN;

    if (!authToken) {
      // Fail closed em produção: sem token configurado, qualquer um poderia
      // forjar um evento de pagamento.
      if (process.env.NODE_ENV === "production") {
        throw new HttpException(
          "Webhook do ASAAS não configurado: defina ASAAS_WEBHOOK_AUTH_TOKEN.",
          503,
        );
      }
    } else if (!token || !safeEqual(token, authToken)) {
      throw new HttpException("Token de webhook inválido", 401);
    }

    const payload = JSON.parse(rawBody.toString("utf8")) as {
      event?: string;
      payment?: { id?: string };
      subscription?: { id?: string };
    };
    const paymentId = payload.payment?.id;
    if (!paymentId) {
      throw new HttpException("Payload de webhook ASAAS inválido", 400);
    }

    const status = this.mapAsaasEvent(payload.event ?? "");
    return {
      type: payload.event ?? "UNKNOWN",
      chargeId: paymentId,
      subscriptionId: payload.subscription?.id,
      status,
    };
  }

  // ───────────────────────── helpers internos ─────────────────────────

  private async createSubscription(
    input: CreateChargeInput,
    value: number,
  ): Promise<CreateChargeResult> {
    // Assinatura mensal do ASAAS → POST /v3/subscriptions. A primeira cobrança
    // vence já no dia seguinte (nextDueDate).
    const subscription = await this.request<{ id: string; status: string }>("/subscriptions", {
      method: "POST",
      body: JSON.stringify({
        customer: input.customerId,
        billingType: input.billingType,
        value,
        nextDueDate: this.dueDate(1),
        cycle: "MONTHLY",
        description: input.description,
      }),
    });

    // Busca a 1ª cobrança da assinatura para obter o `invoiceUrl` (página de
    // pagamento hospedada) e persistir o id da cobrança real.
    const list = await this.request<{
      data?: { id: string; invoiceUrl?: string; status?: string }[];
    }>(`/payments?subscription=${subscription.id}&limit=1`);

    const firstPayment = list.data?.[0];
    if (!firstPayment) {
      throw new HttpException("Não foi possível gerar a cobrança da assinatura", 500);
    }

    return {
      id: firstPayment.id,
      status: "pending",
      paymentUrl: firstPayment.invoiceUrl,
      subscriptionId: subscription.id,
    };
  }

  /** Data de vencimento em YYYY-MM-DD a partir de `daysFromNow` dias. */
  private dueDate(daysFromNow = 3): string {
    const date = new Date();
    date.setDate(date.getDate() + daysFromNow);
    return date.toISOString().slice(0, 10);
  }

  private mapAsaasStatus(status: string): ChargeStatus {
    switch (status) {
      case "RECEIVED":
      case "CONFIRMED":
        return "paid";
      case "FAILED":
        return "failed";
      case "OVERDUE":
        return "expired";
      case "CANCELLED":
      case "REFUNDED":
        return "cancelled";
      default:
        return "pending";
    }
  }

  private mapAsaasEvent(event: string): ChargeStatus | null {
    switch (event) {
      case "PAYMENT_CONFIRMED":
      case "PAYMENT_RECEIVED":
        return "paid";
      case "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED":
      case "PAYMENT_REPROVED_BY_RISK_ANALYSIS":
        return "failed";
      case "PAYMENT_OVERDUE":
        return "expired";
      case "PAYMENT_REFUNDED":
      case "PAYMENT_DELETED":
      case "PAYMENT_BANK_SLIP_CANCELLED":
        return "cancelled";
      default:
        // Eventos não mapeados (ex.: PAYMENT_CREATED, PAYMENT_UPDATED,
        // PAYMENT_CHECKOUT_VIEWED) são ignorados — nunca devem rebaixar o
        // status de uma doação já paga.
        return null;
    }
  }
}

/** Comparação em tempo constante para o token do webhook. */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
