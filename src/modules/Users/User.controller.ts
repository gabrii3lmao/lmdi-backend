import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { UserService } from "./User.service.js";
import {
  userValidationSchema,
  loginValidationSchema,
  changePasswordSchema,
} from "./dto/User.dto.js";
import { UserRepository } from "./User.repository.js";
import { EmailService } from "./Email.service.js";
import { inject, injectable } from "tsyringe";

@injectable()
export class UserController {
  constructor(
    @inject(UserService) private readonly _userService: UserService,
    @inject(UserRepository)
    private readonly _userRepository: UserRepository,
  ) {}

  register = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validatedData = userValidationSchema.parse(req.body);
      const user = await this._userService.register(validatedData);

      return res.status(201).json(user);
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validatedData = loginValidationSchema.parse(req.body);
      const { accessToken, refreshToken, user } =
        await this._userService.login(validatedData);

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
      });

      return res.json({
        message: "Login bem-sucedido!",
        token: accessToken,
        user,
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (_req: Request, res: Response) => {
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
    });
    return res.json({ message: "Logout realizado com sucesso" });
  };

  verifyEmail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token } = req.params;
      await this._userService.verifyEmail(token as string);
      return res.status(200).json({ message: "Email verificado com sucesso!" });
    } catch (error) {
      next(error);
    }
  };

  resendVerification = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email é obrigatório" });
      }
      await this._userService.sendVerificationEmail(email);
      return res.status(200).json({ message: "Email de verificação reenviado!" });
    } catch (error) {
      next(error);
    }
  };

  forgotPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body;

      await this._userService.forgotPassword(email);

      return res.status(200).json({ message: "Email de recuperação enviado!" });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token } = req.params;
      const { password } = req.body;

      await this._userService.resetPassword(token as string, password);

      return res.status(200).json({ message: "Senha atualizada com sucesso!" });
    } catch (error) {
      next(error);
    }
  };

  googleLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { credential } = req.body;

      const { accessToken, refreshToken, user } =
        await this._userService.googleLogin(credential);

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
      });

      return res.json({
        message: "Login com Google bem-sucedido!",
        token: accessToken,
        user,
      });
    } catch (error) {
      next(error);
    }
  };

  refreshToken = async (req: Request, res: Response) => {
    const incomingToken = req.cookies.refreshToken;

    if (!incomingToken) {
      return res.status(401).json({ message: "Refresh token não fornecido" });
    }

    try {
      const { accessToken, refreshToken } =
        await this._userService.refreshAccessToken(incomingToken);

      res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
      });

      return res.json({ accessToken });
    } catch {
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
      });
      return res
        .status(401)
        .json({ message: "Refresh token inválido ou expirado" });
    }
  };

  uploadAvatar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { avatarUrl } = req.body;

      if (!avatarUrl) {
        return res.status(400).json({ message: "avatarUrl é obrigatório" });
      }

      await this._userService.updateAvatar(userId, avatarUrl);

      return res.json({ message: "Avatar atualizado com sucesso!", avatarUrl });
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { name } = req.body;

      const user = await this._userService.updateProfile(userId, { name });

      return res.json(user);
    } catch (error) {
      next(error);
    }
  };

  getProfile = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const user = await this._userService.getProfile(userId);
      return res.json(user);
    } catch (error) {
      next(error);
    }
  };

  changePassword = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { currentPassword, newPassword } = changePasswordSchema.parse(
        req.body,
      );

      await this._userService.changePassword(
        userId,
        currentPassword,
        newPassword,
      );

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
      });

      return res.json({ message: "Senha alterada com sucesso!" });
    } catch (error) {
      next(error);
    }
  };

  acceptTerms = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;
      const { version } = req.body ?? {};
      const result = await this._userService.acceptTerms(userId, version);
      return res.json(result);
    } catch (error) {
      next(error);
    }
  };

  getTermsVersion = (_req: Request, res: Response) => {
    return res.json(this._userService.getTermsVersion());
  };

  deleteAccount = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = req.user!.id;

      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      await this._userService.deleteUser(userId);
      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
      });
      return res.json({ message: "Conta deletada com sucesso" });
    } catch (error) {
      next(error);
    }
  };

  testEmail = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (process.env.NODE_ENV === "production") {
        return res.status(404).json({ message: "Rota não encontrada" });
      }

      const email = req.query.email as string;

      if (!email) {
        return res
          .status(400)
          .json({ message: "Informe ?email=destinatario@email.com" });
      }

      const emailService = new EmailService();
      const token = crypto.randomBytes(20).toString("hex");
      await emailService.sendVerificationEmail(email, token);

      return res.json({ message: `Email de teste enviado para ${email}` });
    } catch (error) {
      next(error);
    }
  };
}
