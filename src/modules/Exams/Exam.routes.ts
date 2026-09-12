import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import termsMiddleware from "../../middlewares/termsMiddleware.js";
import { validate } from "../../middlewares/validationMiddleware.js";

import { ExamController } from "./Exam.controller.js";
import { examValidationSchema } from "./dto/create-exam.js";
import { paginationQuerySchema } from "../common/dto/pagination.dto.js";
import { container } from "../../config/container.js";

const examRouter = Router();

const examController = container.resolve(ExamController);

examRouter.use(authMiddleware, termsMiddleware);

examRouter.post("/", validate(examValidationSchema), examController.create);

examRouter.put(
  "/:examId",
  validate(examValidationSchema),
  examController.update,
);

examRouter.delete("/:examId", examController.delete);

examRouter.get(
  "/class/:classId",
  validate(paginationQuerySchema, "query"),
  examController.listByClass,
);

export default examRouter;
