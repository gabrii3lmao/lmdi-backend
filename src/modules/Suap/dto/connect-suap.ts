import { z } from "zod";

export const authenticateSuapSchema = z.object({
  username: z
    .string({ error: "A matrícula é obrigatória" })
    .trim()
    .min(1, "A matrícula é obrigatória")
    .max(150, "A matrícula é muito longa"),
  password: z
    .string({ error: "A senha é obrigatória" })
    .min(1, "A senha é obrigatória")
    .max(128, "A senha é muito longa"),
});

export const suapPeriodQuerySchema = z.object({
  ano: z.coerce
    .number({ error: "O ano letivo é obrigatório" })
    .int("O ano letivo deve ser um número inteiro")
    .min(2000, "Ano letivo inválido")
    .max(2100, "Ano letivo inválido"),
  periodo: z.coerce
    .number({ error: "O período letivo é obrigatório" })
    .int("O período letivo deve ser um número inteiro")
    .min(1, "Período letivo inválido")
    .max(4, "Período letivo inválido"),
});

export const importClassesSchema = z.object({
  ano: z.coerce
    .number({ error: "O ano letivo é obrigatório" })
    .int("O ano letivo deve ser um número inteiro")
    .min(2000, "Ano letivo inválido")
    .max(2100, "Ano letivo inválido"),
  periodo: z.coerce
    .number({ error: "O período letivo é obrigatório" })
    .int("O período letivo deve ser um número inteiro")
    .min(1, "Período letivo inválido")
    .max(4, "Período letivo inválido"),
  diarioIds: z
    .array(z.coerce.number().int().positive("Diário inválido"))
    .optional(),
});

export type AuthenticateSuapType = z.infer<typeof authenticateSuapSchema>;
export type SuapPeriodQueryType = z.infer<typeof suapPeriodQuerySchema>;
export type ImportClassesType = z.infer<typeof importClassesSchema>;
