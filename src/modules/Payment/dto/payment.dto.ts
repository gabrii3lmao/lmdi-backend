import { z } from "zod";

/**
 * billingType segue os nomes da API do ASAAS.
 * Ver https://docs.asaas.com/reference/criar-nova-cobranca
 */
export const billingTypeSchema = z.enum(["CREDIT_CARD", "PIX", "BOLETO"]);

export const createDonationSchema = z.object({
  name: z.string().min(2, "Informe seu nome").max(120),
  email: z.string().email("E-mail inválido").max(160),
  amountCents: z
    .number()
    .int("O valor deve ser um número inteiro")
    .min(100, "O valor mínimo é R$ 1,00")
    .max(100000, "O valor máximo é R$ 1.000,00"),
  recurring: z.boolean().default(false),
  billingType: billingTypeSchema.default("CREDIT_CARD"),
  // CPF/CNPJ obrigatório — necessário para o ASAAS criar a cobrança em produção.
  cpfCnpj: z
    .string()
    .trim()
    .regex(
      /^\d{11}$|^\d{14}$|^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/,
      "Informe um CPF ou CNPJ válido",
    ),
});

export const donationIdParamsSchema = z.object({
  donationId: z.string().regex(/^[0-9a-fA-F]{24}$/, "ID inválido"),
});

export type CreateDonationDTO = z.infer<typeof createDonationSchema>;
export type BillingType = z.infer<typeof billingTypeSchema>;
