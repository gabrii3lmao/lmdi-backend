import { z } from "zod";

export const userValidationSchema = z.object({
  name: z
    .string({ error: "O nome é obrigatório" })
    .trim()
    .min(1, "O nome não pode estar vazio"),

  email: z.email("Formato de e-mail inválido").toLowerCase(),

  password: z
    .string({ error: "A senha é obrigatória" })
    .min(6, "A senha deve ter no mínimo 6 caracteres"),

  acceptedTerms: z
    .boolean({
      error: "Você deve aceitar os Termos de Uso",
    })
    .refine((value) => value === true, "Você deve aceitar os Termos de Uso"),

  resetPasswordToken: z.string().optional(),
});

export const loginValidationSchema = z.object({
  email: z.email("Formato de e-mail inválido").toLowerCase(),

  password: z
    .string({ error: "A senha é obrigatória" })
    .min(6, "A senha deve ter no mínimo 6 caracteres"),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ error: "A senha atual é obrigatória" })
    .min(1, "A senha atual é obrigatória"),

  newPassword: z
    .string({ error: "A nova senha é obrigatória" })
    .min(6, "A nova senha deve ter no mínimo 6 caracteres"),
});

export type UserValidationType = z.infer<typeof userValidationSchema>;
