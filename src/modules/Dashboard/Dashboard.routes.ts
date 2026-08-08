import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import { DashboardController } from "./Dashboard.controller.js";
import { container } from "../../config/container.js";

const dashboardRouter = Router();

const dashboardController = container.resolve(DashboardController);

dashboardRouter.get("/", authMiddleware, dashboardController.getDashboard);

export default dashboardRouter;
