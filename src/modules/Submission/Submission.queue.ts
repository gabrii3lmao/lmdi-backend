import "dotenv/config";
import { Queue, Worker, Job } from "bullmq";
import { Redis } from "ioredis";
import { processarGabaritoUnico } from "./Template.service.js";
import { gradeExam } from "./Grade.service.js";
import { SubmissionRepository } from "./Submission.repository.js";
import { getIO } from "../../config/socket.js";

const redisConnection = new Redis(
  process.env.REDIS_URL || "redis://127.0.0.1:6379",
  { maxRetriesPerRequest: null },
);

redisConnection.on("error", (err) => {
  console.error("[Redis] Submission queue connection error:", err);
});
redisConnection.on("connect", () => {
  console.log("[Redis] Submission queue connected");
});

export interface ProcessSubmissionJob {
  submissionId: string;
  examId: string;
  imageUrl: string;
  answerKey: string[];
  questionsCount: number;
}

export const submissionQueue = new Queue("process-submissions", {
  connection: redisConnection,
});

const submissionRepo = new SubmissionRepository();

const worker = new Worker(
  "process-submissions",
  async (job: Job<ProcessSubmissionJob>) => {
    const { submissionId, imageUrl, answerKey, questionsCount } = job.data;

    try {
      const studentMarks = await processarGabaritoUnico(imageUrl);

      const gradeResult = gradeExam(answerKey, studentMarks, questionsCount);

      const updated = await submissionRepo.updateStatusAndScore(submissionId, {
        status: "success",
        totalCorrect: gradeResult.totalCorrect,
        score: gradeResult.score,
        details: gradeResult.details,
      });

      const io = getIO();
      if (io) {
        const submission = updated ?? await submissionRepo.findById(submissionId);
        if (submission) {
          io.to(`user:${submission.userId}`).emit("submission:completed", {
            submissionId,
            examId: submission.examId,
            status: "success",
            score: gradeResult.score,
            studentName: submission.studentName,
          });
        }
      }
    } catch (error) {
      console.error(`Erro ao processar job ${job.id}:`, error);
      throw error;
    }
  },
  {
    connection: redisConnection,
    concurrency: 2,
  },
);

worker.on("failed", async (job, _err) => {
  if (job) {
    if (job.attemptsMade === job.opts.attempts) {
      console.log(`Job ${job.id} esgotou as tentativas e falhou.`);
      const updated = await submissionRepo.updateStatusAndScore(job.data.submissionId, {
        status: "error",
      });

      const io = getIO();
      if (io) {
        const submission = updated ?? await submissionRepo.findById(job.data.submissionId);
        if (submission) {
          io.to(`user:${submission.userId}`).emit("submission:completed", {
            submissionId: job.data.submissionId,
            examId: job.data.examId,
            status: "error",
            studentName: submission.studentName,
          });
        }
      }
    } else {
      console.log(
        `Job ${job.id} falhou (tentativa ${job.attemptsMade}). Tentando novamente...`,
      );
    }
  }
});
