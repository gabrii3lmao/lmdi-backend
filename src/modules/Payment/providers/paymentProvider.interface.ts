import type { BillingType } from "../dto/payment.dto.js";

/**
 * Interface do provedor de pagamento.
 *
 * ⚠️ IMPORTANTE — Esta interface foi desenhada espelhando a API do **ASAAS**
 * e é implementada pelo `AsaasPaymentProvider` (API real do ASAAS no ambiente
 * Sandbox). Serviço, controller, rotas e front-end falam apenas com esta
 * interface — o provedor é a única peça que conhece o ASAAS.
 *
 * Mapeamento de conceitos ASAAS ↔ esta interface:
 *
 *   `createCustomer` → POST /v3/customers
 *   `createCharge`   → POST /v3/payments (única) | POST /v3/subscriptions
 *                      + GET /v3/payments?subscription= (recorrente)
 *   `getCharge`      → GET  /v3/payments/:id
 *   `handleWebhook`  → POST recebido do ASAAS (evento de cobrança/assinatura)
 */
export type ChargeStatus = "pending" | "paid" | "failed" | "expired" | "cancelled";

export interface CreateCustomerInput {
  name: string;
  email: string;
  /** CPF/CNPJ opcional (necessário para pagamento no ASAAS). */
  cpfCnpj?: string;
}

export interface CreateChargeInput {
  customerId: string;
  amountCents: number;
  billingType: BillingType;
  description: string;
  recurring: boolean;
  /** URL para onde o ASAAS redireciona o pagador após o pagamento (callback.successUrl). */
  successUrl?: string;
}

export interface CreateChargeResult {
  /** ID da cobrança no provedor (persistido como `providerChargeId`). */
  id: string;
  status: ChargeStatus;
  /** URL hospedada do ASAAS (invoiceUrl) para o front redirecionar e o pagador finalizar. */
  paymentUrl?: string;
  /** Para doações recorrentes, ID da assinatura no ASAAS (persistido como `providerSubscriptionId`). */
  subscriptionId?: string;
}

export interface GetChargeResult {
  id: string;
  status: ChargeStatus;
  billingType: BillingType;
  amountCents: number;
}

export interface WebhookEvent {
  /** Tipo do evento do provedor (ex.: "PAYMENT_CONFIRMED" no ASAAS). */
  type: string;
  /** ID da cobrança relacionada (usa o `providerChargeId` salvo para localizar a doação). */
  chargeId: string;
  /** ID da assinatura (apenas cobranças recorrentes). Usado para localizar a doação via `providerSubscriptionId`. */
  subscriptionId?: string;
  /** Status normalizado. `null` = evento não mapeado e deve ser ignorado. */
  status: ChargeStatus | null;
}

export interface IPaymentProvider {
  createCustomer(input: CreateCustomerInput): Promise<{ id: string }>;

  createCharge(input: CreateChargeInput): Promise<CreateChargeResult>;

  getCharge(id: string): Promise<GetChargeResult>;

  /**
   * Valida o token de autenticação do webhook (header `asaas-access-token`,
   * configurado no painel do ASAAS — opcional) e retorna o evento normalizado.
   */
  handleWebhook(rawBody: Buffer, token?: string): Promise<WebhookEvent>;
}
