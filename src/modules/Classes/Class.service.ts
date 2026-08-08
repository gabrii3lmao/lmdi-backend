import { ClassRepository } from "./Class.repository.js";
import { SubmissionRepository } from "../Submission/Submission.repository.js";
import { type IClass } from "./classModel.js";
import { HttpException } from "../../config/errorHandler.js";
import type { PaginatedResponse } from "../common/dto/pagination.dto.js";
import { inject, singleton } from "tsyringe";

@singleton()
export class ClassService {
  constructor(
    @inject(ClassRepository)
    private readonly _classRepository: ClassRepository,
    @inject(SubmissionRepository)
    private readonly _submissionRepo: SubmissionRepository,
  ) {}

  async createClass(classData: Partial<IClass>): Promise<IClass> {
    return await this._classRepository.create(classData);
  }

  async findAllByTeacher(
    teacherId: string,
    page: number,
    limit: number,
  ): Promise<PaginatedResponse<IClass>> {
    const { data, totalItems } =
      await this._classRepository.findAllByTeacherPaginated(
        teacherId,
        page,
        limit,
      );
    return {
      data,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
      currentPage: page,
    };
  }

  async findById(id: string): Promise<IClass | null> {
    return await this._classRepository.findById(id);
  }

  async updateClass(
    classId: string,
    classData: Partial<IClass>,
    teacherId: string,
  ): Promise<IClass | null> {
    const turma = await this._classRepository.findById(classId);

    if (!turma) throw new HttpException("Turma não encontrada", 404);

    if (turma.teacherId.toString() !== teacherId)
      throw new HttpException("Não autorizado.", 401);

    return await this._classRepository.update(classId, classData);
  }

  async deleteClass(classId: string, teacherId: string) {
    const turma = await this._classRepository.findById(classId);

    if (!turma) throw new HttpException("Turma não encontrada", 404);
    if (turma.teacherId.toString() !== teacherId)
      throw new HttpException("Não autorizado.", 401);


    const submissions = await this._submissionRepo.findByClass(classId);
    const paths = submissions.map((s) => s.imageUrl);

    await this._classRepository.deleteCascade(classId); // deleta os exames e alunos relacionados a turma

    return paths;
  }
}
