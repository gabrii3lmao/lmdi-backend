import Class, { type IClass } from "./classModel.js";
import Submission from "../Submission/Submission.model.js";
import Exam from "../Exams/Exam.model.js";
import { singleton } from "tsyringe";

@singleton()
export class ClassRepository {
  async create(classData: Partial<IClass>): Promise<IClass> {
    return await Class.create(classData);
  }

  async upsertBySuapDiario(
    teacherId: string,
    classData: Partial<IClass> & { suapDiarioId: number },
  ): Promise<{ doc: IClass; wasCreated: boolean }> {
    const existing = await Class.findOne({
      teacherId,
      suapDiarioId: classData.suapDiarioId,
    });

    if (existing) {
      const doc = await Class.findByIdAndUpdate(
        existing._id,
        { $set: classData },
        { returnDocument: "after" },
      );

      return { doc: doc!, wasCreated: false };
    }

    try {
      const doc = await Class.create({ ...classData, teacherId });
      return { doc, wasCreated: true };
    } catch (error) {
      // Corrida entre duas importações simultâneas: o índice único barra a
      // segunda criação, então atualizamos o documento que já existe.
      if ((error as { code?: number }).code === 11000) {
        const doc = await Class.findOneAndUpdate(
          { teacherId, suapDiarioId: classData.suapDiarioId },
          { $set: classData },
          { returnDocument: "after" },
        );

        return { doc: doc!, wasCreated: false };
      }

      throw error;
    }
  }

  async findAllByTeacher(teacherId: string): Promise<IClass[]> {
    return await Class.find({ teacherId });
  }

  async findAllByTeacherPaginated(
    teacherId: string,
    page: number,
    limit: number,
  ): Promise<{ data: IClass[]; totalItems: number }> {
    const skip = (page - 1) * limit;
    const [data, totalItems] = await Promise.all([
      Class.find({ teacherId }).skip(skip).limit(limit),
      Class.countDocuments({ teacherId }),
    ]);
    return { data, totalItems };
  }

  async findById(id: string): Promise<IClass | null> {
    return await Class.findById(id);
  }

  async update(id: string, classData: Partial<IClass>): Promise<IClass | null> {
    return await Class.findByIdAndUpdate(id, classData, { returnDocument: "after" });
  }

  async delete(id: string): Promise<IClass | null> {
    return await Class.findByIdAndDelete(id);
  }

  async deleteCascade(classId: string): Promise<IClass | null> {
    await Submission.deleteMany({ classId });
    await Exam.deleteMany({ classId });
    return await Class.findByIdAndDelete(classId);
  }

  async deleteManyByUserId(userId: string) {
    await Class.deleteMany({ teacherId: userId });
  }

  async countByTeacher(teacherId: string): Promise<number> {
    return await Class.countDocuments({ teacherId });
  }

  async findRecentByTeacher(
    teacherId: string,
    limit: number,
  ): Promise<IClass[]> {
    return await Class.find({ teacherId })
      .sort({ createdAt: -1 })
      .limit(limit);
  }
}
