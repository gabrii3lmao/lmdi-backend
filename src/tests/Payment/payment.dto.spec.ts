import { describe, it, expect } from "vitest";
import {
  createDonationSchema,
  donationIdParamsSchema,
  isValidCpfCnpj,
} from "../../modules/Payment/dto/payment.dto.js";

const validDonation = {
  name: "Maria Silva",
  email: "maria@example.com",
  amountCents: 1500,
  recurring: false,
  billingType: "PIX" as const,
  cpfCnpj: "249.715.637-92",
};

describe("isValidCpfCnpj", () => {
  it("aceita CPF válido com e sem máscara", () => {
    expect(isValidCpfCnpj("249.715.637-92")).toBe(true);
    expect(isValidCpfCnpj("24971563792")).toBe(true);
  });

  it("aceita CNPJ válido", () => {
    expect(isValidCpfCnpj("11.222.333/0001-81")).toBe(true);
  });

  it("rejeita dígito verificador inválido", () => {
    expect(isValidCpfCnpj("249.715.637-93")).toBe(false);
    expect(isValidCpfCnpj("11.222.333/0001-82")).toBe(false);
  });

  it("rejeita sequências repetidas e tamanhos desconhecidos", () => {
    expect(isValidCpfCnpj("111.111.111-11")).toBe(false);
    expect(isValidCpfCnpj("11.111.111/1111-11")).toBe(false);
    expect(isValidCpfCnpj("123")).toBe(false);
  });
});

describe("createDonationSchema", () => {
  it("aceita uma doação válida", () => {
    expect(createDonationSchema.safeParse(validDonation).success).toBe(true);
  });

  it("rejeita CPF/CNPJ inválido", () => {
    const result = createDonationSchema.safeParse({
      ...validDonation,
      cpfCnpj: "111.111.111-11",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita valor fora da faixa permitida", () => {
    expect(
      createDonationSchema.safeParse({ ...validDonation, amountCents: 99 }).success,
    ).toBe(false);
    expect(
      createDonationSchema.safeParse({ ...validDonation, amountCents: 100001 }).success,
    ).toBe(false);
  });
});

describe("donationIdParamsSchema", () => {
  it("aceita publicId de 32 hex e ObjectId antigo de 24 hex", () => {
    expect(
      donationIdParamsSchema.safeParse({ donationId: "a".repeat(32) }).success,
    ).toBe(true);
    expect(
      donationIdParamsSchema.safeParse({ donationId: "a".repeat(24) }).success,
    ).toBe(true);
  });

  it("rejeita formatos desconhecidos", () => {
    expect(
      donationIdParamsSchema.safeParse({ donationId: "donation-123" }).success,
    ).toBe(false);
  });
});
