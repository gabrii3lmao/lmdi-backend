import express from "express";
import { UserController } from "./User.controller.js";
import { container } from "../../config/container.js";
import authMiddleware from "../../middlewares/authMiddleware.js";
const authRouter = express.Router();

const userController = container.resolve(UserController);

authRouter.post("/signup", userController.register);
authRouter.post("/signin", userController.login);
authRouter.get("/terms-version", userController.getTermsVersion);
authRouter.post("/signout", authMiddleware, userController.logout);
authRouter.post("/refresh-token", userController.refreshToken);
authRouter.post("/google", userController.googleLogin);
authRouter.get("/me", authMiddleware, userController.getProfile);
authRouter.post("/accept-terms", authMiddleware, userController.acceptTerms);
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
