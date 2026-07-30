import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import { connection as redisClient } from "../config/redis.js";

let store;

try {
  store = new RedisStore({
    //@ts-expect-error - sendCommand expects a different signature
    sendCommand: async (...args: string[]) => redisClient.call(...args),
  });
} catch {
  console.warn("Redis unavailable — using memory store for rate limiter");
}

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 200,
  message: {
    error:
      "Muitas requisições feitas por este IP, por favor tente novamente mais tarde.",
  },
  store,
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false },
});
