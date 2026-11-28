import { singleton } from "tsyringe";
import { HttpException } from "../../config/errorHandler.js";
import type {
  SuapDiario,
  SuapPaged,
  SuapPeriodo,
  SuapRefreshResult,
  SuapTokenPair,
} from "./suap.types.js";

const DEFAULT_BASE_URL = "https://suap.ifpi.edu.br";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_PAGES = 50;

interface SuapRequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}

/**
 * Credenciais do SUAP inválidas. Usa 422 para não ser confundido com a
 * expiração da sessão do próprio LetMeDoIt (que responde 401).
 */
export class SuapAuthError extends HttpException {
  constructor(message = "Matrícula ou senha do SUAP inválidas.") {
    super(message, 422, "SUAP_AUTH_FAILED");
  }
}

@singleton()
export class SuapClient {
  private get baseUrl(): string {
    return (process.env.SUAP_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  async authenticate(
    username: string,
    password: string,
  ): Promise<SuapTokenPair> {
    return this.request<SuapTokenPair>("/api/token/pair", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
  }

  async refresh(refreshToken: string): Promise<SuapRefreshResult> {
    return this.request<SuapRefreshResult>("/api/token/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
    });
  }

  async listPeriods(accessToken: string): Promise<SuapPeriodo[]> {
    return this.collect<SuapPeriodo>(
      accessToken,
      "/api/ensino/meus-periodos-letivos/",
    );
  }

  async listDiarios(
    accessToken: string,
    anoLetivo: number,
    periodoLetivo: number,
  ): Promise<SuapDiario[]> {
    return this.collect<SuapDiario>(
      accessToken,
      `/api/ensino/meus-diarios/${anoLetivo}/${periodoLetivo}/`,
    );
  }

  private async collect<T>(
    accessToken: string,
    path: string,
  ): Promise<T[]> {
    const items: T[] = [];
    let next: string | null = path;
    let page = 0;

    while (next && page < MAX_PAGES) {
      const data: SuapPaged<T> = await this.request<SuapPaged<T>>(next, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      items.push(...(data.results ?? []));
      next = data.next;
      page += 1;
    }

    return items;
  }

  private async request<T>(
    path: string,
    init: SuapRequestInit = {},
  ): Promise<T> {
    const url = this.resolveUrl(path);

    let response: Response;

    try {
      response = await fetch(url, {
        method: init.method ?? "GET",
        headers: { Accept: "application/json", ...init.headers },
        body: init.body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new HttpException(
        "Não foi possível conectar ao SUAP. Tente novamente em instantes.",
        502,
        "SUAP_UNAVAILABLE",
      );
    }

    if (response.status === 401) {
      throw new SuapAuthError();
    }

    if (response.status === 403) {
      throw new HttpException(
        "Sua conta do SUAP não tem permissão para acessar esses dados.",
        403,
        "SUAP_FORBIDDEN",
      );
    }

    if (!response.ok) {
      throw new HttpException(
        `O SUAP retornou um erro inesperado (${response.status}).`,
        502,
        "SUAP_ERROR",
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new HttpException(
        "O SUAP retornou uma resposta inválida.",
        502,
        "SUAP_INVALID_RESPONSE",
      );
    }
  }

  private resolveUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) {
      if (!path.startsWith(this.baseUrl)) {
        throw new HttpException(
          "O SUAP retornou uma URL de paginação inválida.",
          502,
          "SUAP_INVALID_PAGINATION",
        );
      }
      return path;
    }

    return `${this.baseUrl}${path}`;
  }
}
