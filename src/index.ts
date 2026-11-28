import "reflect-metadata";
import http from "http";
import express from "express";
import Router from "./routes/Router.js";
import mongoose from "mongoose";
import "dotenv/config";
import cors from "cors";
import cookieParser from "cookie-parser";
import "./config/workers.js";
import { setupSocket } from "./config/socket.js";
import errorMiddleware from "./middlewares/errorMiddleware.js";
import { globalLimiter } from "./middlewares/rateLimiterMiddleware.js";

const app = express();
// Um único proxy (Render/nginx) na frente da app. Confiar em `true` permitiria
// que qualquer cliente forjasse o X-Forwarded-For e escapasse do rate limit.
app.set("trust proxy", 1);

const isProduction = process.env.NODE_ENV === "production";

// Origens do front-end permitidas: FRONTEND_URLS (lista separada por vírgula)
// ou, na falta dela, FRONTEND_URL. O localhost só entra fora de produção.
const frontendUrls = (process.env.FRONTEND_URLS ?? process.env.FRONTEND_URL ?? "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);
const allowedOrigins = [
  ...frontendUrls,
  ...(isProduction ? [] : ["http://localhost:5173"]),
];
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

// Webhook de pagamento (ASAAS) precisa do body cru (Buffer) para o provider
// ler o JSON. Este middleware roda ANTES do `express.json()` global para que o
// body não chegue parseado; o body-parser respeita o flag `req._body` e pula.
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(globalLimiter);
app.use("/api", Router);
app.use(errorMiddleware);

const server = http.createServer(app);
setupSocket(server);

async function bootstrap() {
  try {
    await mongoose.connect(process.env.MONGO_URL!);
    console.log("Connected to MongoDB!");
    const PORT = process.env.PORT || 3000;
    server.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error);
    process.exit(1);
  }
}

bootstrap();
