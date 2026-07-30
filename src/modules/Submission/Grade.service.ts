interface IDetail {
  question: number;
  marked: string | null;
  correct: string;
  status: "correct" | "incorrect" | "invalid";
}

interface IGraderResult {
  totalCorrect: number;
  score: number;
  details: IDetail[];
}

export const gradeExam = (
  answerKey: string[],
  studentAnswers: Record<string, string | null>,
  totalQuestions: number,
): IGraderResult => {
  let totalCorrect = 0;

  const details = answerKey.map((correctAnswer, index) => {
    const questionNum = (index + 1).toString();
    const marked = studentAnswers[questionNum] ?? null;
    const isCorrect = marked === correctAnswer;

    if (isCorrect) totalCorrect++;

    return {
      question: index + 1,
      marked,
      correct: correctAnswer,
      status: isCorrect ? "correct" as const : "incorrect" as const,
    };
  });

  const safeTotalQuestions = totalQuestions || answerKey.length || 1;

  const rawScore = (totalCorrect / safeTotalQuestions) * 10;

  const finalScore =
    Number.isNaN(rawScore) || !Number.isFinite(rawScore)
      ? 0
      : Number(rawScore.toFixed(2));

  return {
    totalCorrect,
    score: finalScore,
    details,
  };
};
