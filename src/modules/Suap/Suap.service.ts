import { inject, singleton } from "tsyringe";
import { HttpException } from "../../config/errorHandler.js";
import { decrypt, encrypt } from "../../config/crypto.js";
import { ClassRepository } from "../Classes/Class.repository.js";
import { SuapRepository } from "./Suap.repository.js";
import { SuapAuthError, SuapClient } from "./suap.client.js";
import type {
  SuapDiario,
  SuapDiarioSummary,
  SuapPeriodo,
} from "./suap.types.js";

const MAX_CLASS_NAME_LENGTH = 50;

@singleton()
export class SuapService {
  constructor(
    @inject(SuapRepository) private readonly _suapRepo: SuapRepository,
    @inject(SuapClient) private readonly _client: SuapClient,
    @inject(ClassRepository) private readonly _classRepo: ClassRepository,
  ) {}

  async authenticate(
    teacherId: string,
    username: string,
    password: string,
  ) {
    const tokens = await this._client.authenticate(username, password);

    if (!tokens.access || !tokens.refresh) {
      throw new HttpException(
        "O SUAP não retornou um token válido.",
        502,
        "SUAP_INVALID_TOKEN",
      );
    }

    const periods = await this._client.listPeriods(tokens.access);

    await this._suapRepo.upsertConnection(teacherId, {
      suapUsername: username,
      refreshTokenEnc: encrypt(tokens.refresh),
    });

    return {
      connected: true,
      username,
      periods,
      currentPeriod: pickCurrentPeriod(periods),
    };
  }

  async getPeriods(teacherId: string) {
    const accessToken = await this.getAccessToken(teacherId);
    const periods = await this._client.listPeriods(accessToken);

    return {
      periods,
      currentPeriod: pickCurrentPeriod(periods),
    };
  }

  async listDiarios(
    teacherId: string,
    anoLetivo: number,
    periodoLetivo: number,
  ): Promise<SuapDiarioSummary[]> {
    const accessToken = await this.getAccessToken(teacherId);
    const diarios = await this._client.listDiarios(
      accessToken,
      anoLetivo,
      periodoLetivo,
    );

    return diarios.map(toDiarioSummary);
  }

  async importClasses(
    teacherId: string,
    anoLetivo: number,
    periodoLetivo: number,
    diarioIds?: number[],
  ) {
    const accessToken = await this.getAccessToken(teacherId);
    const diarios = await this._client.listDiarios(
      accessToken,
      anoLetivo,
      periodoLetivo,
    );

    const selected =
      diarioIds && diarioIds.length > 0
        ? diarios.filter((diario) => diarioIds.includes(diario.id))
        : diarios;

    if (selected.length === 0) {
      throw new HttpException(
        "Nenhum diário encontrado para o período selecionado.",
        404,
        "SUAP_NO_DIARIOS",
      );
    }

    let created = 0;
    let updated = 0;
    const classes = [];

    for (const diario of selected) {
      const { doc, wasCreated } = await this._classRepo.upsertBySuapDiario(
        teacherId,
        {
          name: buildClassName(diario),
          suapDiarioId: diario.id,
          suapAnoLetivo: diario.ano_letivo ?? anoLetivo,
          suapPeriodoLetivo: diario.periodo_letivo ?? periodoLetivo,
          source: "suap",
        },
      );

      if (wasCreated) {
        created += 1;
      } else {
        updated += 1;
      }

      classes.push(doc);
    }

    await this._suapRepo.touchLastSync(teacherId);

    return { created, updated, classes };
  }

  async getStatus(teacherId: string) {
    const connection = await this._suapRepo.findByTeacherId(teacherId);

    if (!connection) {
      return { connected: false, username: null, lastSyncAt: null };
    }

    return {
      connected: true,
      username: connection.suapUsername,
      lastSyncAt: connection.lastSyncAt ?? null,
    };
  }

  async disconnect(teacherId: string): Promise<void> {
    await this._suapRepo.deleteByTeacherId(teacherId);
  }

  private async getAccessToken(teacherId: string): Promise<string> {
    const connection = await this._suapRepo.findByTeacherId(teacherId);

    if (!connection) {
      throw new HttpException(
        "Conecte sua conta do SUAP primeiro.",
        400,
        "SUAP_NOT_CONNECTED",
      );
    }

    let refreshToken: string;

    try {
      refreshToken = decrypt(connection.refreshTokenEnc);
    } catch {
      throw new HttpException(
        "Não foi possível ler sua sessão do SUAP. Reconecte sua conta.",
        409,
        "SUAP_SESSION_EXPIRED",
      );
    }

    let result: Awaited<ReturnType<SuapClient["refresh"]>>;

    try {
      result = await this._client.refresh(refreshToken);
    } catch (error) {
      if (error instanceof SuapAuthError) {
        throw new HttpException(
          "Sua sessão do SUAP expirou. Reconecte sua conta.",
          409,
          "SUAP_SESSION_EXPIRED",
        );
      }
      throw error;
    }

    if (!result.access) {
      throw new HttpException(
        "Sua sessão do SUAP expirou. Reconecte sua conta.",
        409,
        "SUAP_SESSION_EXPIRED",
      );
    }

    if (result.refresh && result.refresh !== refreshToken) {
      await this._suapRepo.upsertConnection(teacherId, {
        suapUsername: connection.suapUsername,
        refreshTokenEnc: encrypt(result.refresh),
      });
    }

    return result.access;
  }
}

export function buildClassName(diario: SuapDiario): string {
  const componente = (diario.componente_curricular || "Diário").trim();
  const local = (diario.locais_de_aula ?? [])
    .map((item) => item.trim())
    .find(Boolean);

  const suffix = local ? ` - ${local}` : ` - Diário ${diario.id}`;

  return `${componente}${suffix}`
    .slice(0, MAX_CLASS_NAME_LENGTH)
    .trim();
}

export function pickCurrentPeriod(
  periods: SuapPeriodo[],
): SuapPeriodo | null {
  if (periods.length === 0) return null;

  const now = new Date();
  const ano = now.getFullYear();
  const periodo = now.getMonth() + 1 <= 6 ? 1 : 2;

  const exact = periods.find(
    (item) => item.ano_letivo === ano && item.periodo_letivo === periodo,
  );

  if (exact) return exact;

  return (
    [...periods].sort(
      (a, b) =>
        b.ano_letivo - a.ano_letivo || b.periodo_letivo - a.periodo_letivo,
    )[0] ?? null
  );
}

function toDiarioSummary(diario: SuapDiario): SuapDiarioSummary {
  return {
    id: diario.id,
    anoLetivo: diario.ano_letivo,
    periodoLetivo: diario.periodo_letivo,
    componenteCurricular: diario.componente_curricular,
    locaisDeAula: diario.locais_de_aula ?? [],
    dataInicio: diario.data_inicio,
    dataFim: diario.data_fim,
  };
}
