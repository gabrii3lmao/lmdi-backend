import mongoose from "mongoose";

/**
 * Status normalizado da doação.
 * Mapeamento da API do ASAAS:
 *   PENDING → pending
 *   RECEIVED / CONFIRMED → paid
 *   FAILED → failed
 *   OVERDUE → expired
 *   CANCELLED / REFUNDED → cancelled
 */
export type DonationStatus =
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled";

export interface IDonation extends mongoose.Document {
  /** Identificador público opaco (não expõe o ObjectId do Mongo). */
  publicId: string;
  customerName: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  billingType: "CREDIT_CARD" | "PIX" | "BOLETO";
  recurring: boolean;
  status: DonationStatus;
  /** ID do cliente no provedor (ASAAS `customer.id`) */
  providerCustomerId: string;
  /** ID da cobrança no provedor (ASAAS `payment.id`) */
  providerChargeId: string;
  /** Para doações recorrentes, ID da assinatura no provedor (ASAAS `subscription.id`) */
  providerSubscriptionId?: string;
  /** Em `pending`, data limite para o pagamento ser considerado expirado */
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const donationSchema = new mongoose.Schema<IDonation>(
  {
    publicId: { type: String, required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    amountCents: { type: Number, required: true, min: 100 },
    currency: { type: String, default: "BRL" },
    billingType: {
      type: String,
      enum: ["CREDIT_CARD", "PIX", "BOLETO"],
      default: "CREDIT_CARD",
    },
    recurring: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["pending", "paid", "failed", "expired", "cancelled"],
      default: "pending",
    },
    providerCustomerId: { type: String },
    providerChargeId: { type: String },
    providerSubscriptionId: { type: String },
    expiresAt: { type: Date },
  },
  { timestamps: true },
);

donationSchema.index({ publicId: 1 }, { unique: true, sparse: true });
donationSchema.index({ providerChargeId: 1 }, { unique: true, sparse: true });
donationSchema.index({ providerSubscriptionId: 1 }, { sparse: true });

const Donation = mongoose.model<IDonation>("Donation", donationSchema);

export default Donation;
