import mongoose, { Document, Schema } from "mongoose";

export interface ISuapConnection extends Document {
  teacherId: Schema.Types.ObjectId | string;
  suapUsername: string;
  refreshTokenEnc: string;
  lastSyncAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const suapConnectionSchema = new mongoose.Schema<ISuapConnection>(
  {
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    suapUsername: { type: String, required: true, trim: true },
    // Somente o refresh token é guardado, sempre cifrado. A senha nunca é persistida.
    refreshTokenEnc: { type: String, required: true },
    lastSyncAt: { type: Date },
  },
  { timestamps: true },
);

const SuapConnection = mongoose.model<ISuapConnection>(
  "SuapConnection",
  suapConnectionSchema,
);

export default SuapConnection;
