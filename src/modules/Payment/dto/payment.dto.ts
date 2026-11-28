import { z } from "zod";

/**
 * billingType segue os nomes da API do ASAAS.
 * Ver https://docs.asaas.com/reference/criar-nova-cobranca
 */
export const billingTypeSchema = z.enum(["CREDIT_CARD", "PIX", "BOLETO"]);

function isValidCpf(digits: string): boolean {
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return false;

  const checkDigit = (length: number): number => {
    let total = 0;
    for (let i = 0; i < length; i++) {
      total += Number(digits[i]) * (length + 1 - i);
    }
    const rest = (total * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return (
    checkDigit(9) === Number(digits[9]) &&
    checkDigit(10) === Number(digits[10])
  );
}

function isValidCnpj(digits: string): boolean {
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const checkDigit = (length: number): number => {
    const weights =
      length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    let total = 0;
    for (let i = 0; i < length; i++) {
      total += Number(digits[i]) * weights[i]!;
    }
    const rest = total % 11;
    return rest < 2 ? 0 : 11 - rest;
  };

  return (
    checkDigit(12) === Number(digits[12]) &&
    checkDigit(13) === Number(digits[13])
  );
}

/** Valida CPF/CNPJ pelo dígito verificador, aceitando ou não máscara. */
export function isValidCpfCnpj(value: string): boolean {
  const digits = value.replace(/\D/g, "");

  if (digits.length === 11) return isValidCpf(digits);
  if (digits.length === 14) return isValidCnpj(digits);

  return false;
}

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
    .refine(isValidCpfCnpj, "Informe um CPF ou CNPJ válido"),
});

export const donationIdParamsSchema = z.object({
  // 32 hex = publicId (novo); 24 hex = ObjectId de doações antigas (compatibilidade).
  donationId: z
    .string()
    .regex(/^[0-9a-f]{32}$|^[0-9a-f]{24}$/i, "ID inválido"),
});

export type CreateDonationDTO = z.infer<typeof createDonationSchema>;
export type BillingType = z.infer<typeof billingTypeSchema>;
