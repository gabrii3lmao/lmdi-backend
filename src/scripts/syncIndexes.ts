import "dotenv/config";
import mongoose from "mongoose";

import Class from "../modules/Classes/classModel.js";
import Exam from "../modules/Exams/Exam.model.js";
import Submission from "../modules/Submission/Submission.model.js";
import User from "../modules/Users/userModel.js";
import Donation from "../modules/Payment/Donation.model.js";
import SuapConnection from "../modules/Suap/SuapConnection.model.js";

const models = [
  { name: "Class", model: Class },
  { name: "Exam", model: Exam },
  { name: "Submission", model: Submission },
  { name: "User", model: User },
  { name: "Donation", model: Donation },
  { name: "SuapConnection", model: SuapConnection },
];

async function syncIndexes() {
  const mongoUrl = process.env.MONGO_URL;

  if (!mongoUrl) {
    console.error("MONGO_URL não definida.");
    process.exit(1);
  }

  await mongoose.connect(mongoUrl);
  console.log("Conectado ao MongoDB. Criando índices...");

  for (const { name, model } of models) {
    try {
      await model.createIndexes();
      console.log(`[ok] ${name}`);
    } catch (error) {
      console.error(`[erro] ${name}:`, error);
    }
  }

  await mongoose.disconnect();
  console.log("Concluído.");
}

syncIndexes().catch((error) => {
  console.error("Falha ao sincronizar índices:", error);
  process.exit(1);
});
