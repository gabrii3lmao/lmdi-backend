import express from "express";

import authRouter from "../modules/Users/User.routes.js";
import examRouter from "../modules/Exams/Exam.routes.js";
import submissionRouter from "../modules/Submission/Submission.routes.js";
import classRouter from "../modules/Classes/Class.routes.js";
import dashboardRouter from "../modules/Dashboard/Dashboard.routes.js";
import sheetRouter from "../modules/Sheet/sheet.routes.js";
import paymentRouter from "../modules/Payment/Payment.routes.js";
import suapRouter from "../modules/Suap/Suap.routes.js";

const router = express.Router();

// health endpoint
router.get("/ping", (req, res) => {
    res.send("PONG");
});

router.use("/auth", authRouter);
router.use("/exams", examRouter);
router.use("/submissions", submissionRouter);
router.use("/classes", classRouter);
router.use("/dashboard", dashboardRouter);
router.use("/exams", sheetRouter);
router.use("/payments", paymentRouter);
router.use("/suap", suapRouter);

export default router;
