/**
 * Tipos del dominio — espejo estricto del esquema del paquete Python
 * `simulador_riesgo` v1.0.0. Cualquier divergencia entre estos tipos y las
 * dataclasses de Python es un bug de paridad, no una "adaptación".
 */

export const VARIABLES_REQUERIDAS = [
  'precio_usd_ton',
  'trm',
  'flete_usd',
  'seguro_usd',
  'merma_pct',
  'arancel_pct',
] as const;

export type NombreVariable = (typeof VARIABLES_REQUERIDAS)[number];

export const DISTRIBUCIONES = [
  'normal',
  'normal_truncada',
  'lognormal',
  'triangular',
  'pert',
  'beta',
  'uniforme',
  'discreta',
  'bootstrap',
  'constante',
] as const;

export type Distribucion = (typeof DISTRIBUCIONES)[number];

export interface VariableAleatoria {
  nombre: NombreVariable;
  distribucion: Distribucion;
  /** Parámetros según la distribución (ver quantiles.ts). */
  parametros: Record<string, number | number[]>;
  /** Trazabilidad obligatoria: URL, serie histórica o juicio experto. */
  fuente: string;
  unidad?: string;
  descripcion?: string;
}

export type Incoterm = 'FOB' | 'CFR' | 'CIF' | 'DDP';

/** Simplificación documentada de Incoterms® 2020 (idéntica a config.py). */
export const REGLAS_INCOTERM: Record<
  Incoterm,
  { pagaFlete: boolean; pagaSeguro: boolean; pagaArancel: boolean }
> = {
  FOB: { pagaFlete: false, pagaSeguro: false, pagaArancel: false },
  CFR: { pagaFlete: true, pagaSeguro: false, pagaArancel: false },
  CIF: { pagaFlete: true, pagaSeguro: true, pagaArancel: false },
  DDP: { pagaFlete: true, pagaSeguro: true, pagaArancel: true },
};

export interface FichaOperacion {
  producto: string;
  mercadoDestino: string;
  incoterm: Incoterm;
  volumenTon: number;
  costoProduccionCopTon: number;
  costosFijosCop: number;
  comisionPct: number;
  plazoPagoDias: number;
  tasaFinancieraEa: number;
}

export interface CoberturaForward {
  pctCubierto: number;
  tasaForward: number;
}

export interface Correlacion {
  a: NombreVariable;
  b: NombreVariable;
  rho: number;
}

export interface ConfigSimulacion {
  ficha: FichaOperacion;
  variables: Record<NombreVariable, VariableAleatoria>;
  correlaciones: Correlacion[];
  cobertura: CoberturaForward | null;
  nSimulaciones: number;
  semilla: number;
  umbralAlertaPerdida: number;
}

export interface Percentiles {
  p1: number;
  p5: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
}

export interface Metricas {
  nEscenarios: number;
  media: number;
  mediana: number;
  desviacion: number;
  probPerdida: number;
  probGanancia: number;
  percentiles: Percentiles;
  var95: number;
  cvar95: number;
  margenMedianoPct: number;
  trmCriticaP50: number | null;
  trmCriticaP90: number | null;
}

export interface FilaTornado {
  variable: NombreVariable;
  rhoSpearman: number;
  absRho: number;
}

export interface FilaQuintil {
  variable: NombreVariable;
  quintil: number;
  probPerdida: number;
  n: number;
}

export interface ResultadoSimulacion {
  metricas: Metricas;
  tornado: FilaTornado[];
  riesgoCondicional: FilaQuintil[];
  histograma: { conteos: number[]; bordes: number[] };
  /** Curva P(utilidad > x) submuestreada para graficar (~400 puntos). */
  excedencia: { x: number[]; p: number[] };
  metadatos: {
    versionModelo: string;
    timestampIso: string;
    semilla: number;
    nSimulaciones: number;
    incoterm: Incoterm;
    producto: string;
    mercadoDestino: string;
    cobertura: CoberturaForward | null;
    fuentes: Record<string, string>;
    correlaciones: Correlacion[];
  };
  duracionMs: number;
}

export const VERSION_MODELO = '1.0.0';
export const DIAS_ANIO = 365;
export const MIN_SIMULACIONES = 1_000;
export const MIN_SIMULACIONES_CONFIABLE = 10_000;
export const MIN_DATOS_BOOTSTRAP = 30;
