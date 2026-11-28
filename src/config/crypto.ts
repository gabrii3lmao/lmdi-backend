import crypto from "node:crypto";
import { HttpException } from "./errorHandler.js";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getKey(): Buffer {
  const secret = process.env.SUAP_TOKEN_ENCRYPTION_KEY;

  if (!secret) {
    throw new HttpException(
      "SUAP_TOKEN_ENCRYPTION_KEY não configurada no servidor.",
      500,
    );
  }

  // Deriva 32 bytes a partir de qualquer segredo configurado.
  return crypto.createHash("sha256").update(secret).digest();
}

export function encrypt(value: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [iv, authTag, encrypted]
    .map((part) => part.toString("base64"))
    .join(".");
}

export function decrypt(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");

  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Token cifrado inválido.");
  }

  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getKey(),
      Buffer.from(ivB64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);

    return decrypted.toString("utf8");
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw new Error("Falha ao decifrar o token.", { cause: error });
  }
}
