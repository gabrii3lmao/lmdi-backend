export interface SuapTokenPair {
  access: string;
  refresh: string;
  username?: string;
}

export interface SuapRefreshResult {
  access: string | null;
  refresh?: string;
}

export interface SuapPeriodo {
  ano_letivo: number;
  periodo_letivo: number;
}

export interface SuapProfessorDiario {
  nome: string;
  matricula: string;
  email: string;
  foto?: string;
  nome_usual?: string | null;
}

export interface SuapParticipante {
  foto: string;
  nome: string;
  nome_social: string | null;
  matricula: string;
  email: string;
}

export interface SuapDiario {
  id: number;
  ano_letivo: number;
  periodo_letivo: number;
  componente_curricular: string;
  professores: SuapProfessorDiario[];
  locais_de_aula: string[];
  data_inicio: string;
  data_fim: string;
  participantes: SuapParticipante[] | null;
}

export interface SuapPaged<T> {
  results: T[];
  count: number;
  next: string | null;
  previous: string | null;
}

export interface SuapDiarioSummary {
  id: number;
  anoLetivo: number;
  periodoLetivo: number;
  componenteCurricular: string;
  locaisDeAula: string[];
  dataInicio: string;
  dataFim: string;
}
