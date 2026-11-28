import { Router } from "express";
import { validate } from "../../middlewares/validationMiddleware.js";
import { PaymentController } from "./Payment.controller.js";
import { container } from "../../config/container.js";
import {
  createDonationSchema,
  donationIdParamsSchema,
} from "./dto/payment.dto.js";
import {
  donationCreateLimiter,
  donationReadLimiter,
} from "../../middlewares/rateLimiterMiddleware.js";

const paymentRouter = Router();

const paymentController = container.resolve(PaymentController);

// Rotas de doação são públicas (não usam authMiddleware) — a página /doar
// funciona para qualquer visitante, logado ou não.
paymentRouter.post(
  "/donations",
  donationCreateLimiter,
  validate(createDonationSchema),
  paymentController.createDonation,
);

paymentRouter.get(
  "/donations/:donationId",
  donationReadLimiter,
  validate(donationIdParamsSchema, "params"),
  paymentController.getDonation,
);

/**
 * POST /webhook — confirmação de pagamento do ASAAS.
 * O body precisa chegar cru (Buffer) para o provider ler o JSON.
 * O `express.raw` para este path é registrado em `src/index.ts` ANTES do
 * `express.json()` global (ver comentário lá).
 */
paymentRouter.post("/webhook", paymentController.handleWebhook);

export default paymentRouter;
