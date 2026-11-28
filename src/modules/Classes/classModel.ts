import mongoose, { Document, Schema } from "mongoose";

export interface IClass extends Document {
  name: string;
  teacherId: string | Schema.Types.ObjectId;
  source?: "manual" | "suap";
  suapDiarioId?: number;
  suapAnoLetivo?: number;
  suapPeriodoLetivo?: number;
}

const classSchema = new mongoose.Schema<IClass>(
  {
    name: { type: String, required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User" },
    source: {
      type: String,
      enum: ["manual", "suap"],
      default: "manual",
    },
    suapDiarioId: { type: Number },
    suapAnoLetivo: { type: Number },
    suapPeriodoLetivo: { type: Number },
  },
  { timestamps: true },
);

classSchema.index({ teacherId: 1, createdAt: -1 });
// Garante que reimportar o mesmo diário atualize a turma em vez de duplicá-la.
classSchema.index(
  { teacherId: 1, suapDiarioId: 1 },
  { unique: true, sparse: true },
);

const Class = mongoose.model<IClass>("Class", classSchema);

export default Class;