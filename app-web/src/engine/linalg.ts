/**
 * Álgebra lineal mínima para la cópula gaussiana: matriz de correlación
 * objetivo y descomposición de Cholesky (k ~ 6: costo trivial).
 */

import type { ConfigSimulacion } from './types';
import { VARIABLES_REQUERIDAS } from './types';

/** Orden canónico y estable de variables (alfabético, como en Python). */
export function nombresOrdenados(): string[] {
  return [...VARIABLES_REQUERIDAS].sort();
}

export function construirMatrizCorrelacion(
  config: ConfigSimulacion,
): number[][] {
  const nombres = nombresOrdenados();
  const indice = new Map(nombres.map((n, i) => [n, i]));
  const k = nombres.length;
  const m: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => (i === j ? 1 : 0)),
  );
  for (const { a, b, rho } of config.correlaciones) {
    const i = indice.get(a)!;
    const j = indice.get(b)!;
    m[i][j] = rho;
    m[j][i] = rho;
  }
  return m;
}

/**
 * Cholesky inferior. Lanza si la matriz no es definida-positiva
 * (correlaciones mutuamente incompatibles), con el mismo mensaje
 * pedagógico del paquete Python.
 */
export function cholesky(m: number[][]): number[][] {
  const k = m.length;
  const l: number[][] = Array.from({ length: k }, () =>
    new Array<number>(k).fill(0),
  );
  for (let i = 0; i < k; i += 1) {
    for (let j = 0; j <= i; j += 1) {
      let suma = 0;
      for (let t = 0; t < j; t += 1) suma += l[i][t] * l[j][t];
      if (i === j) {
        const d = m[i][i] - suma;
        if (d <= 0) {
          throw new Error(
            'La matriz de correlaciones no es definida-positiva: las ' +
              'correlaciones declaradas son mutuamente incompatibles. ' +
              'Reduzca las magnitudes de rho o elimine pares.',
          );
        }
        l[i][j] = Math.sqrt(d);
      } else {
        l[i][j] = (m[i][j] - suma) / l[j][j];
      }
    }
  }
  return l;
}
