import { ExamRepository } from "../Exams/Exam.repository.js";
import { ClassRepository } from "../Classes/Class.repository.js";
import { HttpException } from "../../config/errorHandler.js";
import { buildSheetLayout } from "./layout/sheetLayout.js";
import { renderSheetPdf } from "./generators/pdf.generator.js";
import { renderSheetDocx } from "./generators/docx.generator.js";
import { renderSheetImage } from "./generators/image.generator.js";
import { inject, singleton } from "tsyringe";

export type SheetFormat = "pdf" | "docx" | "image";

@singleton()
export class SheetService {
  constructor(
    @inject(ExamRepository)
    private readonly _examRepository: ExamRepository,
    @inject(ClassRepository)
    private readonly _classRepository: ClassRepository,
  ) {}

  private async loadExam(examId: string, teacherId: string) {
    const exam = await this._examRepository.findByIdAndTeacher(
      examId,
      teacherId,
    );

    if (!exam) {
      throw new HttpException("Gabarito não encontrado", 404);
    }

    const classId = exam.classId?.toString();
    const klass = classId
      ? await this._classRepository.findById(classId)
      : null;

    return {
      exam,
      className: klass?.name ?? "",
    };
  }

  private buildCode(examId: string): string {
    let hash = 0;

    for (let i = 0; i < examId.length; i++) {
      hash = (hash << 5) - hash + examId.charCodeAt(i);
      hash |= 0;
    }

    return (hash >>> 0).toString(36).toUpperCase().padStart(4, "0").slice(0, 6);
  }

  async generate(
    examId: string,
    teacherId: string,
    format: SheetFormat,
    options?: { date?: string },
  ): Promise<Buffer> {
    const { exam, className } = await this.loadExam(examId, teacherId);

    const layout = buildSheetLayout({
      title: exam.title,
      className,
      questionsCount: exam.questionsCount ?? exam.answerKey.length,
      choicesCount: exam.choicesCount ?? 5,
      date:
        options?.date ??
        new Date().toLocaleDateString("pt-BR"),
      code: this.buildCode(exam._id.toString()),
    });

    if (format === "pdf") {
      return await renderSheetPdf(layout);
    }

    return await renderSheetDocx(layout);
  }

  async generateImage(
    examId: string,
    teacherId: string,
    options?: { date?: string },
  ): Promise<Buffer> {
    const { exam, className } = await this.loadExam(examId, teacherId);

    const layout = buildSheetLayout({
      title: exam.title,
      className,
      questionsCount: exam.questionsCount ?? exam.answerKey.length,
      choicesCount: exam.choicesCount ?? 5,
      date:
        options?.date ??
        new Date().toLocaleDateString("pt-BR"),
      code: this.buildCode(exam._id.toString()),
    });

    return await renderSheetImage(layout);
  }
}
