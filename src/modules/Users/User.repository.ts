import User, { type IUser } from "./userModel.js";
import type { RegisterUserType } from "./dto/userTypes.js";
import { singleton } from "tsyringe";

@singleton()
export class UserRepository {
  async create(userData: RegisterUserType): Promise<IUser> {
    return await User.create(userData);
  }

  async findByEmail(email: string): Promise<IUser | null> {
    return await User.findOne({
      email,
    });
  }

  async setPasswordResetToken(email: string, token: string, expires: number) {
    return await User.findOneAndUpdate(
      { email },
      { resetPasswordToken: token, resetPasswordExpires: expires },
      { new: true },
    );
  }

  async resetPasswordByToken(token: string, newPassword: string) {
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return null;

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();
    return user;
  }

  async findById(id: string): Promise<IUser | null> {
    return await User.findById(id);
  }

  async updateRefreshToken(userId: string, token: string | null) {
    return await User.findByIdAndUpdate(
      userId,
      { refreshToken: token },
      { returnDocument: "after" },
    );
  }

  async deleteById(id: string) {
    const deletedUser = await User.findByIdAndDelete(id);
    return deletedUser;
  }

  async findByEmailVerificationToken(token: string): Promise<IUser | null> {
    return await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: new Date() },
    });
  }

  async markAsVerified(userId: string): Promise<void> {
    await User.findByIdAndUpdate(userId, {
      isVerified: true,
      $unset: { emailVerificationToken: "", emailVerificationExpires: "" },
    });
  }

  async updateAvatar(userId: string, avatarUrl: string) {
    return await User.findByIdAndUpdate(
      userId,
      { avatarUrl },
      { returnDocument: "after" },
    );
  }

  async setVerificationToken(
    email: string,
    token: string,
    expires: Date,
  ): Promise<IUser | null> {
    return await User.findOneAndUpdate(
      { email },
      { emailVerificationToken: token, emailVerificationExpires: expires },
      { new: true },
    );
  }

  async setAcceptedTerms(
    userId: string,
    acceptedTermsVersion: string,
  ): Promise<IUser | null> {
    return await User.findByIdAndUpdate(
      userId,
      {
        acceptedTermsAt: new Date(),
        acceptedTermsVersion,
      },
      { returnDocument: "after" },
    );
  }
}
