import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import termsMiddleware from "../../middlewares/termsMiddleware.js";
import { validate } from "../../middlewares/validationMiddleware.js";
import { suapLimiter } from "../../middlewares/rateLimiterMiddleware.js";
import { container } from "../../config/container.js";
import { SuapController } from "./Suap.controller.js";
import {
  authenticateSuapSchema,
  importClassesSchema,
  suapPeriodQuerySchema,
} from "./dto/connect-suap.js";

const suapController = container.resolve(SuapController);

const suapRouter = Router();

suapRouter.use(authMiddleware, termsMiddleware);

suapRouter.post(
  "/authenticate",
  suapLimiter,
  validate(authenticateSuapSchema),
  suapController.authenticate,
);

suapRouter.get("/periods", suapController.getPeriods);

suapRouter.get(
  "/diarios",
  validate(suapPeriodQuerySchema, "query"),
  suapController.listDiarios,
);

suapRouter.post(
  "/import",
  suapLimiter,
  validate(importClassesSchema),
  suapController.importClasses,
);

suapRouter.get("/status", suapController.getStatus);

suapRouter.delete("/connection", suapController.disconnect);

export default suapRouter;
