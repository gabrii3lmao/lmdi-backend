import { Router } from "express";
import authMiddleware from "../../middlewares/authMiddleware.js";
import { ClassController } from "./Class.controller.js";
import { validate } from "../../middlewares/validationMiddleware.js";
import { classValidationSchema } from "./dto/create-class.js";
import { paginationQuerySchema } from "../common/dto/pagination.dto.js";
import { container } from "../../config/container.js";

const classController = container.resolve(ClassController);

const classRouter = Router();

classRouter.get(
  "/",
  authMiddleware,
  validate(paginationQuerySchema, "query"),
  classController.getClasses,
);
classRouter.post(
  "/",
  authMiddleware,
  validate(classValidationSchema),
  classController.createClass,
);
classRouter.put(
  "/:id",
  authMiddleware,
  validate(classValidationSchema),
  classController.updateClass,
);
classRouter.delete("/:id", authMiddleware, classController.deleteClass);

export default classRouter;
