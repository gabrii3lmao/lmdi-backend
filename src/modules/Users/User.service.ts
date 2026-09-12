import generateToken, { verifyRefreshToken } from "../../config/jwtService.js";
import type { LoginUserType, RegisterUserType } from "./dto/userTypes.js";
import { UserRepository } from "./User.repository.js";
import crypto from "crypto";
import { EmailService } from "./Email.service.js";
import { HttpException } from "../../config/errorHandler.js";
import { OAuth2Client } from "google-auth-library";
import { DeleteUserDataService } from "./DeleteUserData.service.js";
import { inject, singleton } from "tsyringe";
import { OAUTH2_CLIENT } from "../../config/di.tokens.js";
import { TERMS_VERSION } from "../../config/terms.js";

export { TERMS_VERSION };

@singleton()
export class UserService {
  constructor(
    @inject(UserRepository)
    private readonly _userRepository: UserRepository,
    @inject(EmailService) private readonly _emailService: EmailService,
    @inject(DeleteUserDataService)
    private readonly _deleteUserDataService: DeleteUserDataService,
    @inject(OAUTH2_CLIENT) private readonly _googleClient: OAuth2Client,
  ) {}

  async register(userData: RegisterUserType) {
    const existingUser = await this._userRepository.findByEmail(userData.email);

    if (existingUser) {
      throw new HttpException("Email already in use", 400);
    }

    const user = await this._userRepository.create({
      ...userData,
      acceptedTermsAt: new Date(),
      acceptedTermsVersion: TERMS_VERSION,
    });

    const token = crypto.randomBytes(20).toString("hex");
    const expires = new Date(Date.now() + 3600000);

    await this._userRepository.setVerificationToken(user.email, token, expires);

    this._emailService.sendVerificationEmail(user.email, token).catch((err) => {
      console.error("[Email] Failed to send verification email:", err);
    });

    return {
      message: "Conta criada! Verifique seu email antes de fazer login.",
    };
  }

  async login(userData: LoginUserType) {
    const user = await this._userRepository.findByEmail(userData.email);

    if (!user) {
      throw new HttpException("Invalid credentials", 401);
    }

    const isPasswordValid = await user.isValidPassword(userData.password);

    if (!isPasswordValid) {
      throw new HttpException("Invalid credentials", 401);
    }

    const { accessToken, refreshToken } = generateToken({
      id: user._id,
      email: user.email,
    });

    user.refreshToken = refreshToken;

    await this._userRepository.updateRefreshToken(
      user._id.toString(),
      refreshToken,
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified,
        avatarUrl: user.avatarUrl || undefined,
        acceptedTermsAt: user.acceptedTermsAt || undefined,
        acceptedTermsVersion: user.acceptedTermsVersion || undefined,
        termsVersion: TERMS_VERSION,
      },
    };
  }

  getTermsVersion() {
    return { version: TERMS_VERSION };
  }

  async acceptTerms(userId: string, version?: string) {
    if (version && version !== TERMS_VERSION) {
      throw new HttpException("Versão dos termos desatualizada", 409);
    }

    const user = await this._userRepository.setAcceptedTerms(
      userId,
      TERMS_VERSION,
    );
    if (!user) {
      throw new HttpException("User not found", 404);
    }
    return {
      acceptedTermsAt: user.acceptedTermsAt,
      acceptedTermsVersion: user.acceptedTermsVersion,
      termsVersion: TERMS_VERSION,
    };
  }

  async sendVerificationEmail(email: string) {
    const user = await this._userRepository.findByEmail(email);
    if (!user) {
      throw new HttpException("Email not found", 404);
    }

    if (user.isVerified) {
      throw new HttpException("Email já verificado", 400);
    }

    const token = crypto.randomBytes(20).toString("hex");
    const expires = new Date(Date.now() + 3600000);

    await this._userRepository.setVerificationToken(email, token, expires);

    this._emailService.sendVerificationEmail(user.email, token).catch((err) => {
      console.error("[Email] Failed to resend verification email:", err);
    });
  }

  async verifyEmail(token: string) {
    const user = await this._userRepository.findByEmailVerificationToken(token);
    if (!user) {
      throw new HttpException("Token inválido ou expirado", 400);
    }

    await this._userRepository.markAsVerified(user._id.toString());
  }

  async forgotPassword(email: string) {
    const user = await this._userRepository.findByEmail(email);
    if (!user) {
      throw new HttpException("Email not found", 404);
    }

    const token = crypto.randomBytes(20).toString("hex");
    const expires = Date.now() + 3600000; // 1 hora

    await this._userRepository.setPasswordResetToken(email, token, expires);

    this._emailService.sendPasswordResetEmail(user.email, token).catch((err) => {
      console.error("[Email] Failed to send password reset email:", err);
    });
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this._userRepository.resetPasswordByToken(
      token,
      newPassword,
    );

    if (!user) {
      throw new HttpException("Invalid or expired token", 400);
    }

    return user;
  }

  async refreshAccessToken(incomingToken: string) {
    const decoded = verifyRefreshToken(incomingToken) as {
      id: string;
      email: string;
    };
    const user = await this._userRepository.findById(decoded.id);

    if (!user || user.refreshToken !== incomingToken) {
      throw new HttpException("Invalid refresh token", 401);
    }

    const { accessToken, refreshToken } = generateToken({
      id: user._id,
      email: user.email,
    });

    await this._userRepository.updateRefreshToken(
      user._id.toString(),
      refreshToken,
    );

    return { accessToken, refreshToken };
  }

  async googleLogin(idToken: string) {
    const ticket = await this._googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.email) {
      throw new HttpException("Token do Google inválido", 401);
    }

    const { email, name, picture } = payload;

    let user = await this._userRepository.findByEmail(email);

    if (!user) {
      const firstName = name ? name.split(" ")[0] : "Professor";
      user = await this._userRepository.create({
        email,
        name: firstName,
        password: crypto.randomBytes(20).toString("hex"),
        isVerified: true,
        avatarUrl: picture,
      });
    } else if (picture && !user.avatarUrl) {
      await this._userRepository.updateAvatar(user._id.toString(), picture);
      user.avatarUrl = picture;
    }

    const { accessToken, refreshToken } = generateToken({
      id: user._id,
      email: user.email,
    });

    await this._userRepository.updateRefreshToken(
      user._id.toString(),
      refreshToken,
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isVerified: true,
        avatarUrl: user.avatarUrl || undefined,
        acceptedTermsAt: user.acceptedTermsAt || undefined,
        acceptedTermsVersion: user.acceptedTermsVersion || undefined,
        termsVersion: TERMS_VERSION,
      },
    };
  }

  async getProfile(userId: string) {
    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new HttpException("User not found", 404);
    }
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || undefined,
      isVerified: user.isVerified,
      createdAt: user.createdAt || undefined,
      acceptedTermsAt: user.acceptedTermsAt || undefined,
      acceptedTermsVersion: user.acceptedTermsVersion || undefined,
      termsVersion: TERMS_VERSION,
    };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new HttpException("User not found", 404);
    }

    const isCurrentValid = await user.isValidPassword(currentPassword);
    if (!isCurrentValid) {
      throw new HttpException("Senha atual incorreta", 401);
    }

    user.password = newPassword;
    user.refreshToken = undefined;
    await user.save();
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    return await this._userRepository.updateAvatar(userId, avatarUrl);
  }

  async updateProfile(userId: string, data: { name?: string; email?: string }) {
    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new HttpException("User not found", 404);
    }

    if (data.name) {
      user.name = data.name;
    }
    if (data.email && data.email !== user.email) {
      const existing = await this._userRepository.findByEmail(data.email);
      if (existing) {
        throw new HttpException("Email already in use", 400);
      }
      user.email = data.email;
    }

    await user.save();

    return {
      id: user._id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl || undefined,
    };
  }

  async deleteUser(userId: string) {
    const user = await this._userRepository.findById(userId);
    if (!user) {
      throw new HttpException("User not found", 404);
    }

    await this._deleteUserDataService.execute(userId);
  }
}
