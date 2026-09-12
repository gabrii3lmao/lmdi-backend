import type { NextFunction, Request, Response } from "express";
import { container } from "../config/container.js";
import { UserRepository } from "../modules/Users/User.repository.js";
import { TERMS_VERSION } from "../config/terms.js";

const userRepository = container.resolve(UserRepository);

export default async (req: Request, res: Response, next: NextFunction) => {
  const userId = req.user?.id;

  if (!userId) {
    return res
      .status(401)
      .json({ message: "Acesso negado. Nenhum usuário autenticado." });
  }

  try {
    const user = await userRepository.findById(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.acceptedTermsVersion !== TERMS_VERSION) {
      return res.status(403).json({
        code: "TERMS_NOT_ACCEPTED",
        message: "Você precisa aceitar os Termos de Uso vigentes.",
        termsVersion: TERMS_VERSION,
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
};
