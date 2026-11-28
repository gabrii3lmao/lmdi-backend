import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import { connection as redisClient } from "../config/redis.js";

function createStore(prefix: string) {
  try {
    return new RedisStore({
      prefix,
      //@ts-expect-error - sendCommand expects a different signature
      sendCommand: async (...args: string[]) => redisClient.call(...args),
    });
  } catch {
    console.warn(
      `Redis unavailable — using memory store for rate limiter (${prefix})`,
    );
    return undefined;
  }
}

const baseOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
} as const;

const tooManyRequests = (message: string) => ({ error: message });

export const globalLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 200,
  message: tooManyRequests(
    "Muitas requisições feitas por este IP, por favor tente novamente mais tarde.",
  ),
  store: createStore("rl:global:"),
});

// Login/Google: 10 tentativas por 15 min; logins bem-sucedidos não contam.
export const loginLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: tooManyRequests(
    "Muitas tentativas de login. Tente novamente em alguns minutos.",
  ),
  store: createStore("rl:login:"),
});

// Cadastro: 5 contas por hora por IP.
export const signupLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: tooManyRequests(
    "Muitas contas criadas a partir deste IP. Tente novamente mais tarde.",
  ),
  store: createStore("rl:signup:"),
});

// Envio de e-mails (reset, verificação, teste): 3 por hora por IP.
export const emailLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 3,
  message: tooManyRequests(
    "Muitos pedidos de e-mail. Tente novamente mais tarde.",
  ),
  store: createStore("rl:email:"),
});

// Tokens (verificação de e-mail, reset de senha): 10 por 15 min por IP.
export const tokenLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: tooManyRequests(
    "Muitas tentativas. Tente novamente em alguns minutos.",
  ),
  store: createStore("rl:token:"),
});

// SUAP (autenticação/importação): 5 tentativas por 15 min; sucessos não contam.
export const suapLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: tooManyRequests(
    "Muitas tentativas de conexão com o SUAP. Tente novamente em alguns minutos.",
  ),
  store: createStore("rl:suap:"),
});

// Doações — criação: cada chamada cria cliente + cobrança no ASAAS. 5 por hora.
export const donationCreateLimiter = rateLimit({
  ...baseOptions,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: tooManyRequests(
    "Muitas tentativas de doação a partir deste IP. Tente novamente mais tarde.",
  ),
  store: createStore("rl:donation:create:"),
});

// Doações — consulta: o front faz polling do status (até ~40 consultas por
// doação), então o limite precisa ser mais folgado que o de criação.
export const donationReadLimiter = rateLimit({
  ...baseOptions,
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: tooManyRequests(
    "Muitas consultas de doação. Tente novamente em alguns minutos.",
  ),
  store: createStore("rl:donation:read:"),
});
