import express from "express";
import { UserController } from "./User.controller.js";
import { UserService } from "./User.service.js";
import { UserRepository } from "./User.repository.js";
import authMiddleware from "../../middlewares/authMiddleware.js";
const authRouter = express.Router();

const userRepository = new UserRepository();
const userService = new UserService(userRepository);
const userController = new UserController(userService, userRepository);

authRouter.post("/signup", userController.register);
authRouter.post("/signin", userController.login);
authRouter.post("/signout", authMiddleware, userController.logout);
authRouter.post("/refresh-token", userController.refreshToken);
authRouter.post("/google", userController.googleLogin);
authRouter.get("/me", authMiddleware, userController.getProfile);
authRouter.patch("/avatar", authMiddleware, userController.uploadAvatar);
authRouter.patch("/profile", authMiddleware, userController.updateProfile);
authRouter.delete(
  "/delete-account",
  authMiddleware,
  userController.deleteAccount,
);

authRouter.get("/verify-email/:token", userController.verifyEmail);

authRouter.post("/resend-verification", userController.resendVerification);

authRouter.post("/forgot-password", userController.forgotPassword);
authRouter.post("/reset-password/:token", userController.resetPassword);

authRouter.post("/test-email", userController.testEmail);

export default authRouter;
