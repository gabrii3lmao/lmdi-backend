import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import termsMiddleware from "../../middlewares/termsMiddleware.js";
import { validate } from "../../middlewares/validationMiddleware.js";
import { SubmissionController } from "./Submission.controller.js";
import {
  createSubmissionSchema,
  submissionIdParamsSchema,
  classIdParamsSchema,
  examIdQuerySchema,
  examIdParamsSchema,
  updateSubmissionSchema,
  deleteSubmissionParamsSchema,
} from "./dto/submission.dto.js";
import { paginationQuerySchema } from "../common/dto/pagination.dto.js";
import { container } from "../../config/container.js";

const submissionRouter = Router();
const submissionController = container.resolve(SubmissionController);

submissionRouter.use(authMiddleware, termsMiddleware);

submissionRouter.get(
  "/upload-signature",
  submissionController.getUploadSignature,
);

submissionRouter.post(
  "/",
  validate(createSubmissionSchema),
  submissionController.createSubmission,
);

submissionRouter.get(
  "/",
  validate(examIdQuerySchema, "query"),
  validate(paginationQuerySchema, "query"),
  submissionController.getAllSubmissions,
);

submissionRouter.get(
  "/class/:classId",
  validate(classIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  submissionController.getSubmissionsByClass,
);

submissionRouter.get(
  "/:submissionId/answers",
  validate(submissionIdParamsSchema, "params"),
  submissionController.getSubmissionAnswers,
);

submissionRouter.get(
  "/:examId/export",
  validate(examIdParamsSchema, "params"),
  submissionController.exportReport,
);

submissionRouter.get(
  "/:examId/analytics",
  validate(examIdParamsSchema, "params"),
  submissionController.getAnalytics,
);

submissionRouter.post(
  "/:submissionId/reprocess",
  validate(submissionIdParamsSchema, "params"),
  submissionController.reprocess,
);

submissionRouter.post(
  "/:examId/batch-reprocess",
  validate(examIdParamsSchema, "params"),
  submissionController.batchReprocess,
);

submissionRouter.put(
  "/:submissionId",
  validate(submissionIdParamsSchema, "params"),
  validate(updateSubmissionSchema),
  submissionController.update,
);

submissionRouter.delete(
  "/:submissionId",
  validate(deleteSubmissionParamsSchema, "params"),
  submissionController.delete,
);

export default submissionRouter;
