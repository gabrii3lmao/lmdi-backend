import type { Request, Response, NextFunction } from "express";
import { inject, injectable } from "tsyringe";
import { PaymentService } from "./Payment.service.js";

@injectable()
export class PaymentController {
  constructor(
    @inject(PaymentService)
    private readonly _paymentService: PaymentService,
  ) {}

  /** POST /api/payments/donations — cria a cobrança (público, sem auth). */
  createDonation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const donation = await this._paymentService.createDonation(req.body);
      return res.status(201).json(donation);
    } catch (error) {
      next(error);
    }
  };

  /** GET /api/payments/donations/:donationId — status da doação (público). */
  getDonation = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const donation = await this._paymentService.getDonation(
        req.params.donationId as string,
      );
      return res.status(200).json(donation);
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/payments/webhook — confirmação de pagamento do ASAAS.
   * O body é cru (Buffer) e o token de autenticação (header
   * `asaas-access-token`) é validado pelo provider quando configurado.
   */
  handleWebhook = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenHeader = req.headers["asaas-access-token"];
      const token = typeof tokenHeader === "string" ? tokenHeader : undefined;

      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? {}));

      await this._paymentService.handleWebhook(rawBody, token);
      return res.status(200).json({ received: true });
    } catch (error) {
      next(error);
    }
  };
}
