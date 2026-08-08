import "reflect-metadata";
import { container } from "tsyringe";
import { OAuth2Client } from "google-auth-library";
import { submissionQueue } from "../modules/Submission/Submission.queue.js";
import { AsaasPaymentProvider } from "../modules/Payment/providers/asaas.provider.js";
import { SUBMISSION_QUEUE, OAUTH2_CLIENT, PAYMENT_PROVIDER } from "./di.tokens.js";

container.register(SUBMISSION_QUEUE, {
  useValue: submissionQueue,
});

container.register(OAUTH2_CLIENT, {
  useValue: new OAuth2Client(process.env.GOOGLE_CLIENT_ID),
});

/**
 * Provedor de pagamento ativo: integração real com a API do ASAAS (sandbox).
 * O app boota sem chave — o erro claro aparece só ao criar a cobrança.
 */
const provider = new AsaasPaymentProvider();

container.register(PAYMENT_PROVIDER, {
  useValue: provider,
});

export { container };
