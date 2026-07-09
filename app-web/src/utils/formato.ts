/**
 * Formato numérico es-CO y etiquetas legibles del dominio.
 */

import type { NombreVariable } from '../engine/types';

const formatoCop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function fmtCop(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  return formatoCop.format(valor);
}

export function fmtNum(valor: number, decimales = 0): string {
  if (!Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: decimales,
    minimumFractionDigits: 0,
  }).format(valor);
}

export function fmtPct(fraccion: number, decimales = 1): string {
  if (!Number.isFinite(fraccion)) return '—';
  return `${new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: decimales,
  }).format(fraccion * 100)} %`;
}

/** Formato compacto para ejes: $32 M, $1,2 mil M, -$450 mil. */
export function fmtCopCompacto(valor: number): string {
  if (!Number.isFinite(valor)) return '—';
  const signo = valor < 0 ? '-' : '';
  const abs = Math.abs(valor);
  if (abs >= 1e9) return `${signo}$${fmtNum(abs / 1e9, 1)} mil M`;
  if (abs >= 1e6) return `${signo}$${fmtNum(abs / 1e6, abs < 1e7 ? 1 : 0)} M`;
  if (abs >= 1e3) return `${signo}$${fmtNum(abs / 1e3, 0)} mil`;
  return `${signo}$${fmtNum(abs, 0)}`;
}

export const ETIQUETAS_VARIABLE: Record<NombreVariable, string> = {
  precio_usd_ton: 'Precio de venta',
  trm: 'TRM',
  flete_usd: 'Flete internacional',
  seguro_usd: 'Seguro de la carga',
  merma_pct: 'Merma en tránsito',
  arancel_pct: 'Arancel destino',
};

export const UNIDADES_VARIABLE: Record<NombreVariable, string> = {
  precio_usd_ton: 'USD/ton',
  trm: 'COP/USD',
  flete_usd: 'USD/envío',
  seguro_usd: 'USD/envío',
  merma_pct: 'fracción',
  arancel_pct: 'fracción',
};

export const ETIQUETAS_DISTRIBUCION: Record<string, string> = {
  normal: 'Normal',
  normal_truncada: 'Normal truncada',
  lognormal: 'Lognormal',
  triangular: 'Triangular',
  pert: 'PERT',
  beta: 'Beta',
  uniforme: 'Uniforme',
  discreta: 'Escenarios discretos',
  bootstrap: 'Bootstrap (serie propia)',
  constante: 'Constante',
};
