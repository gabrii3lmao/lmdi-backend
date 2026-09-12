import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import termsMiddleware from "../../middlewares/termsMiddleware.js";
import { SheetController } from "./sheet.controller.js";
import { container } from "../../config/container.js";

const sheetRouter = Router();

const sheetController = container.resolve(SheetController);

sheetRouter.use(authMiddleware, termsMiddleware);

sheetRouter.get("/:examId/sheet/pdf", sheetController.downloadPdf);
sheetRouter.get("/:examId/sheet/docx", sheetController.downloadDocx);
sheetRouter.get("/:examId/sheet/image", sheetController.downloadImage);

export default sheetRouter;
