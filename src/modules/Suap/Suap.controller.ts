import type { NextFunction, Request, Response } from "express";
import { inject, injectable } from "tsyringe";
import { HttpException } from "../../config/errorHandler.js";
import { SuapService } from "./Suap.service.js";
import type {
  AuthenticateSuapType,
  ImportClassesType,
  SuapPeriodQueryType,
} from "./dto/connect-suap.js";

interface AuthRequest extends Request {
  user?: { id: string };
}

@injectable()
export class SuapController {
  constructor(
    @inject(SuapService) private readonly _suapService: SuapService,
  ) {}

  authenticate = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      const { username, password } = req.body as AuthenticateSuapType;
      const result = await this._suapService.authenticate(
        teacherId,
        username,
        password,
      );

      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getPeriods = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      const result = await this._suapService.getPeriods(teacherId);

      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  listDiarios = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      const { ano, periodo } = req.query as unknown as SuapPeriodQueryType;
      const diarios = await this._suapService.listDiarios(
        teacherId,
        ano,
        periodo,
      );

      return res.status(200).json({ diarios });
    } catch (error) {
      next(error);
    }
  };

  importClasses = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      const { ano, periodo, diarioIds } = req.body as ImportClassesType;
      const result = await this._suapService.importClasses(
        teacherId,
        ano,
        periodo,
        diarioIds,
      );

      return res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getStatus = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      const status = await this._suapService.getStatus(teacherId);

      return res.status(200).json(status);
    } catch (error) {
      next(error);
    }
  };

  disconnect = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const teacherId = req.user?.id;

      if (!teacherId) throw new HttpException("Usuário não autenticado", 401);

      await this._suapService.disconnect(teacherId);

      return res
        .status(200)
        .json({ message: "Conta do SUAP desconectada com sucesso." });
    } catch (error) {
      next(error);
    }
  };
}
