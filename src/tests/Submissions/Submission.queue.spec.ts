import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockUpdateStatusAndScore,
  mockGradeExam,
  mockProcessarGabaritoUnico,
  mockAddBulk,
  capturedWorkerCallback,
  capturedFailedHandler,
} = vi.hoisted(() => {
  let workerCb: ((job: unknown) => Promise<void>) | null = null;
  let failedCb: ((job: unknown, err: Error) => Promise<void>) | null = null;

  return {
    mockUpdateStatusAndScore: vi.fn(),
    mockGradeExam: vi.fn(),
    mockProcessarGabaritoUnico: vi.fn(),
    mockAddBulk: vi.fn(),
    capturedWorkerCallback: {
      get value() {
        return workerCb;
      },
      set value(cb: ((job: unknown) => Promise<void>) | null) {
        workerCb = cb;
      },
    } as { value: ((job: unknown) => Promise<void>) | null },
    capturedFailedHandler: {
      get value() {
        return failedCb;
      },
      set value(cb: ((job: unknown, err: Error) => Promise<void>) | null) {
        failedCb = cb;
      },
    } as { value: ((job: unknown, err: Error) => Promise<void>) | null },
  };
});

vi.mock("../../modules/Submission/Submission.repository.js", () => ({
  SubmissionRepository: class {
    updateStatusAndScore = mockUpdateStatusAndScore;
  },
}));

vi.mock("../../modules/Submission/Grade.service.js", () => ({
  gradeExam: mockGradeExam,
}));

vi.mock("../../modules/Submission/Template.service.js", () => ({
  processarGabaritoUnico: mockProcessarGabaritoUnico,
}));

vi.mock("bullmq", () => ({
  Queue: class {
    addBulk = mockAddBulk;
  },
  Worker: class {
    constructor(_name: string, callback: (job: unknown) => Promise<void>) {
      capturedWorkerCallback.value = callback;
    }
    on(event: string, handler: unknown) {
      if (event === "failed") {
        capturedFailedHandler.value = handler as (job: unknown, err: Error) => Promise<void>;
      }
      return this;
    }
  },
}));

vi.mock("ioredis", () => ({
  Redis: class {
    on = vi.fn();
  },
}));

import { submissionQueue } from "../../modules/Submission/Submission.queue.js";

function makeJob(data: Record<string, unknown>, attempts = 1, maxAttempts = 3) {
  return {
    data,
    id: "job-1",
    attemptsMade: attempts,
    opts: { attempts: maxAttempts },
  } as never;
}

describe("Submission.queue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("deve exportar a queue", () => {
    expect(submissionQueue).toBeDefined();
  });

  it("deve processar job com sucesso e chamar updateStatusAndScore", async () => {
    mockProcessarGabaritoUnico.mockResolvedValue({ "1": "A", "2": "B" });
    mockGradeExam.mockReturnValue({
      totalCorrect: 2,
      score: 10,
      details: [],
    });

    await capturedWorkerCallback.value!(
      makeJob({
        submissionId: "sub-1",
        examId: "exam-1",
        imageUrl: "https://img.url/test.jpg",
        answerKey: ["A", "B"],
        questionsCount: 2,
      }),
    );

    expect(mockUpdateStatusAndScore).toHaveBeenCalledWith("sub-1", {
      status: "success",
      totalCorrect: 2,
      score: 10,
      details: [],
    });
  });

  it("deve lançar erro se o Gemini falhar", async () => {
    mockProcessarGabaritoUnico.mockRejectedValue(new Error("Gemini error"));

    await expect(
      capturedWorkerCallback.value!(
        makeJob({
          submissionId: "sub-2",
          examId: "exam-1",
          imageUrl: "https://img.url/fail.jpg",
          answerKey: ["A"],
          questionsCount: 1,
        }),
      ),
    ).rejects.toThrow("Gemini error");
  });

  it("deve marcar como error no evento failed quando esgotar tentativas", async () => {
    const job = makeJob(
      { submissionId: "sub-3", examId: "exam-1", imageUrl: "", answerKey: [], questionsCount: 0 },
      3,
      3,
    );

    await capturedFailedHandler.value!(job, new Error("Final error"));

    expect(mockUpdateStatusAndScore).toHaveBeenCalledWith("sub-3", {
      status: "error",
    });
  });
});
