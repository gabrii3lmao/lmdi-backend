import express from "express";
import { UserController } from "./User.controller.js";
import { container } from "../../config/container.js";
import authMiddleware from "../../middlewares/authMiddleware.js";
import {
  emailLimiter,
  loginLimiter,
  signupLimiter,
  tokenLimiter,
} from "../../middlewares/rateLimiterMiddleware.js";
const authRouter = express.Router();

const userController = container.resolve(UserController);

authRouter.post("/signup", signupLimiter, userController.register);
authRouter.post("/signin", loginLimiter, userController.login);
authRouter.get("/terms-version", userController.getTermsVersion);
authRouter.post("/signout", authMiddleware, userController.logout);
authRouter.post("/refresh-token", userController.refreshToken);
authRouter.post("/google", loginLimiter, userController.googleLogin);
authRouter.get("/me", authMiddleware, userController.getProfile);
authRouter.patch("/password", authMiddleware, userController.changePassword);
authRouter.post("/accept-terms", authMiddleware, userController.acceptTerms);
authRouter.patch("/avatar", authMiddleware, userController.uploadAvatar);
authRouter.patch("/profile", authMiddleware, userController.updateProfile);
authRouter.delete(
  "/delete-account",
  authMiddleware,
  userController.deleteAccount,
);

authRouter.get("/verify-email/:token", tokenLimiter, userController.verifyEmail);

authRouter.post(
  "/resend-verification",
  emailLimiter,
  userController.resendVerification,
);

authRouter.post(
  "/forgot-password",
  emailLimiter,
  userController.forgotPassword,
);
authRouter.post(
  "/reset-password/:token",
  tokenLimiter,
  userController.resetPassword,
);

authRouter.post("/test-email", emailLimiter, userController.testEmail);

export default authRouter;
