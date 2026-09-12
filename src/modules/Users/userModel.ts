import mongoose, { Document } from "mongoose";
import bcrypt from "bcrypt";

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string | Promise<string>;
  refreshToken?: string;
  resetPasswordToken?: string | undefined;
  resetPasswordExpires?: Date | undefined | number;
  role: string | string[];
  isVerified: boolean;
  emailVerificationToken?: string;
  emailVerificationExpires?: Date;
  avatarUrl?: string;
  acceptedTermsAt?: Date;
  acceptedTermsVersion?: string;
  createdAt?: Date;
  isValidPassword(password: string): Promise<boolean>;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    refreshToken: {
      type: String,
      required: false,
    },
    resetPasswordToken: {
      type: String,
    },
    resetPasswordExpires: {
      type: Date,
    },
    role: { type: String, enum: ["admin", "teacher"], default: "teacher" },
    isVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String },
    emailVerificationExpires: { type: Date },
    avatarUrl: { type: String, required: false },
    acceptedTermsAt: { type: Date, required: false },
    acceptedTermsVersion: { type: String, required: false },
  },
  { timestamps: true },
);

userSchema.index({ emailVerificationToken: 1 });
userSchema.index({ resetPasswordToken: 1 });

userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password as string, salt);
});

userSchema.methods.isValidPassword = async function (password: string) {
  try {
    return await bcrypt.compare(password, this.password);
  } catch (error) {
    throw new Error("Password comparison failed", { cause: error });
  }
};

const User = mongoose.model<IUser>("User", userSchema);
export default User;
