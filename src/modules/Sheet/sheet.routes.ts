import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import { ExamRepository } from "../Exams/Exam.repository.js";
import { ClassRepository } from "../Classes/Class.repository.js";
import { SheetService } from "./sheet.service.js";
import { SheetController } from "./sheet.controller.js";

const sheetRouter = Router();

const sheetService = new SheetService(
  new ExamRepository(),
  new ClassRepository(),
);
const sheetController = new SheetController(sheetService);

sheetRouter.use(authMiddleware);

sheetRouter.get("/:examId/sheet/pdf", sheetController.downloadPdf);
sheetRouter.get("/:examId/sheet/docx", sheetController.downloadDocx);
sheetRouter.get("/:examId/sheet/image", sheetController.downloadImage);

export default sheetRouter;
