import type { NextFunction, Request, Response } from "express";
import { SheetService } from "./sheet.service.js";
import { HttpException } from "../../config/errorHandler.js";
import { inject, injectable } from "tsyringe";

@injectable()
export class SheetController {
  constructor(
    @inject(SheetService) private readonly _sheetService: SheetService,
  ) {}

  private download = async (
    req: Request,
    res: Response,
    next: NextFunction,
    format: "pdf" | "docx",
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) {
        throw new HttpException("Não autenticado", 401);
      }

      const { examId } = req.params;
      const date =
        typeof req.query.date === "string" ? req.query.date : undefined;

      const buffer = await this._sheetService.generate(
        examId as string,
        teacherId,
        format,
        { date },
      );

      const isPdf = format === "pdf";

      res.setHeader(
        "Content-Type",
        isPdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="folha-de-respostas-${examId}.${format}"`,
      );
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  };

  downloadPdf = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    await this.download(req, res, next, "pdf");
  };

  downloadDocx = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    await this.download(req, res, next, "docx");
  };

  downloadImage = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) {
        throw new HttpException("Não autenticado", 401);
      }

      const { examId } = req.params;
      const date =
        typeof req.query.date === "string" ? req.query.date : undefined;

      const buffer = await this._sheetService.generateImage(
        examId as string,
        teacherId,
        { date },
      );

      res.setHeader("Content-Type", "image/png");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="folha-de-respostas-${examId}.png"`,
      );
      res.send(buffer);
    } catch (error) {
      next(error);
    }
  };
}
