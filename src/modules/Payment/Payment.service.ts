import crypto from "node:crypto";
import { inject, singleton } from "tsyringe";
import { HttpException } from "../../config/errorHandler.js";
import { PAYMENT_PROVIDER } from "../../config/di.tokens.js";
import { DonationRepository } from "./Donation.repository.js";
import type { CreateDonationDTO } from "./dto/payment.dto.js";
import type { IPaymentProvider } from "./providers/paymentProvider.interface.js";
import type { DonationStatus, IDonation } from "./Donation.model.js";

@singleton()
export class PaymentService {
  constructor(
    @inject(DonationRepository)
    private readonly _donationRepo: DonationRepository,
    @inject(PAYMENT_PROVIDER)
    private readonly _provider: IPaymentProvider,
  ) {}

  /**
   * Cria a doação: cliente + cobrança no ASAAS (sandbox) e persiste
   * localmente. Retorna os dados para o front finalizar o pagamento
   * (`paymentUrl` — página de pagamento hospedada do ASAAS).
   */
  async createDonation(data: CreateDonationDTO) {
    const description = "Doação para o LetMeDoIt";

    const customer = await this._provider.createCustomer({
      name: data.name,
      email: data.email,
      cpfCnpj: data.cpfCnpj,
    });

    const charge = await this._provider.createCharge({
      customerId: customer.id,
      amountCents: data.amountCents,
      billingType: data.billingType,
      description,
      recurring: data.recurring,
      // Opt-in: só envia callback.successUrl se ASAAS_CALLBACK_SUCCESS_URL
      // estiver definida (o domínio precisa estar cadastrado no painel do ASAAS).
      successUrl: process.env.ASAAS_CALLBACK_SUCCESS_URL || undefined,
    });

    const donation = await this._donationRepo.create({
      // ID público opaco: o front usa este valor para consultar o status,
      // sem expor o ObjectId sequencial do Mongo.
      publicId: crypto.randomBytes(16).toString("hex"),
      customerName: data.name,
      customerEmail: data.email,
      amountCents: data.amountCents,
      currency: "BRL",
      billingType: data.billingType,
      recurring: data.recurring,
      status: charge.status,
      providerCustomerId: customer.id,
      providerChargeId: charge.id,
      providerSubscriptionId: charge.subscriptionId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return {
      id: donation.publicId ?? donation._id.toString(),
      amountCents: donation.amountCents,
      billingType: donation.billingType,
      recurring: donation.recurring,
      status: donation.status,
      ...(charge.paymentUrl ? { paymentUrl: charge.paymentUrl } : {}),
    };
  }

  /**
   * Consulta o status da doação. Pergunta o status real ao provedor (assim o
   * fluxo funciona mesmo sem webhook em dev) e atualiza o registro local.
   */
  async getDonation(id: string) {
    // 32 hex = publicId; 24 hex = ObjectId (doações antigas, compatibilidade).
    const donation =
      id.length === 32
        ? await this._donationRepo.findByPublicId(id)
        : await this._donationRepo.findById(id);

    if (!donation) {
      throw new HttpException("Doação não encontrada", 404);
    }

    let status: DonationStatus = donation.status;
    if (donation.providerChargeId) {
      try {
        const charge = await this._provider.getCharge(donation.providerChargeId);
        status = charge.status;
        if (status !== donation.status) {
          await this._donationRepo.updateStatus(id, status);
        }
      } catch {
        // Falha ao consultar o provedor não derruba a resposta — mantém o último status.
      }
    }

    return this.serialize(donation, status);
  }

  /**
   * Processa o webhook do ASAAS, localiza a doação e atualiza o status.
   * Retorna o evento normalizado.
   */
  async handleWebhook(rawBody: Buffer, token?: string) {
    const event = await this._provider.handleWebhook(rawBody, token);

    // Evento não mapeado (ex.: PAYMENT_CREATED, PAYMENT_UPDATED): ignora em
    // vez de regravar "pending" e rebaixar uma doação já paga.
    if (event.status === null) {
      return event;
    }

    const donation =
      (event.subscriptionId
        ? await this._donationRepo.findByProviderSubscriptionId(event.subscriptionId)
        : null) ??
      (await this._donationRepo.findByProviderChargeId(event.chargeId));

    if (!donation) {
      // Evento sem doação correspondente (ex.: webhook duplicado ou de outro fluxo).
      return event;
    }

    await this._donationRepo.updateStatus(donation._id.toString(), event.status);

    if (event.subscriptionId && !donation.providerSubscriptionId) {
      await this._donationRepo.updateSubscriptionId(
        donation._id.toString(),
        event.subscriptionId,
      );
    }

    return event;
  }

  private serialize(donation: IDonation, status: DonationStatus) {
    return {
      id: donation.publicId ?? donation._id.toString(),
      customerName: donation.customerName,
      customerEmail: donation.customerEmail,
      amountCents: donation.amountCents,
      currency: donation.currency,
      billingType: donation.billingType,
      recurring: donation.recurring,
      status,
      createdAt: donation.createdAt,
      expiresAt: donation.expiresAt,
    };
  }
}
