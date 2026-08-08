import { UserRepository } from "./User.repository.js";
import { ClassRepository } from "../Classes/Class.repository.js";
import { SubmissionRepository } from "../Submission/Submission.repository.js";
import { ExamRepository } from "../Exams/Exam.repository.js";
import { inject, singleton } from "tsyringe";

@singleton()
export class DeleteUserDataService {
  constructor(
    @inject(UserRepository) private readonly _userRepository: UserRepository,
    @inject(ClassRepository) private readonly _classRepository: ClassRepository,
    @inject(SubmissionRepository)
    private readonly _submissionRepository: SubmissionRepository,
    @inject(ExamRepository) private readonly _examRepository: ExamRepository,
  ) {}

  execute = async (userId: string) => {
    await Promise.all([
      this._classRepository.deleteManyByUserId(userId),
      this._submissionRepository.deleteManyByUserId(userId),
      this._examRepository.deleteManyByUserId(userId),
    ]);

    await this._userRepository.deleteById(userId);
  };
}
