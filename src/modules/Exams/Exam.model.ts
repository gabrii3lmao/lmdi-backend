import mongoose, { Document, Schema } from "mongoose";

export interface IExam extends Document {
  title: string;
  classId: Schema.Types.ObjectId | string;
  questionsCount: number;
  choicesCount: number;
  answerKey: string[];
  teacherId: Schema.Types.ObjectId | string;
}

const examSchema = new mongoose.Schema<IExam>(
  {
    title: { type: String, required: true },
    classId: { type: Schema.Types.ObjectId, ref: "Class", required: true },
    questionsCount: Number,
    choicesCount: Number,
    answerKey: [String],
    teacherId: {type: Schema.Types.ObjectId, ref: "User", required: true},
  },
  { timestamps: true },
);

examSchema.index({ teacherId: 1 });
examSchema.index({ classId: 1 });

const Exam = mongoose.model<IExam>("Exam", examSchema);

export default Exam;
