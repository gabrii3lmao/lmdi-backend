import { describe, it, expect, vi, beforeEach } from "vitest";
import { DeleteUserDataService } from "../../modules/Users/DeleteUserData.service.js";
import type { UserRepository } from "../../modules/Users/User.repository.js";
import type { ClassRepository } from "../../modules/Classes/Class.repository.js";
import type { SubmissionRepository } from "../../modules/Submission/Submission.repository.js";
import type { ExamRepository } from "../../modules/Exams/Exam.repository.js";
import type { SuapRepository } from "../../modules/Suap/Suap.repository.js";

describe("DeleteUserDataService", () => {
  let userRepo: Partial<UserRepository>;
  let classRepo: Partial<ClassRepository>;
  let submissionRepo: Partial<SubmissionRepository>;
  let examRepo: Partial<ExamRepository>;
  let suapRepo: Partial<SuapRepository>;
  let service: DeleteUserDataService;

  beforeEach(() => {
    userRepo = { deleteById: vi.fn() };
    classRepo = { deleteManyByUserId: vi.fn() };
    submissionRepo = { deleteManyByUserId: vi.fn() };
    examRepo = { deleteManyByUserId: vi.fn() };
    suapRepo = { deleteByTeacherId: vi.fn() };

    service = new DeleteUserDataService(
      userRepo as UserRepository,
      classRepo as ClassRepository,
      submissionRepo as SubmissionRepository,
      examRepo as ExamRepository,
      suapRepo as SuapRepository,
    );
  });

  it("deve deletar dados de todos os módulos em paralelo e depois o usuário", async () => {
    await service.execute("user-1");

    expect(classRepo.deleteManyByUserId).toHaveBeenCalledWith("user-1");
    expect(submissionRepo.deleteManyByUserId).toHaveBeenCalledWith("user-1");
    expect(examRepo.deleteManyByUserId).toHaveBeenCalledWith("user-1");
    expect(suapRepo.deleteByTeacherId).toHaveBeenCalledWith("user-1");
    expect(userRepo.deleteById).toHaveBeenCalledWith("user-1");
  });

  it("deve lançar erro se um dos repositórios falhar", async () => {
    vi.mocked(submissionRepo.deleteManyByUserId!).mockRejectedValue(
      new Error("DB error"),
    );

    await expect(service.execute("user-1")).rejects.toThrow("DB error");
  });
});
