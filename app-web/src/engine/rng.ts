/**
 * Números aleatorios y funciones estadísticas base.
 *
 * - mulberry32: PRNG sembrado, rápido y suficiente para Monte Carlo de
 *   negocio (no criptográfico). Referencia: Tommy Ettinger, dominio
 *   público (https://github.com/bryc/code/blob/master/jsstuff/pseudorandom.md).
 * - normalInv: inversa de la CDF normal estándar, algoritmo de Peter
 *   Acklam (error relativo < 1.15e-9). Verificada contra scipy en los
 *   golden tests con tolerancia 1e-6.
 * - normalCdf: CDF normal vía aproximación de erf (Abramowitz & Stegun
 *   7.1.26, |error| <= 1.5e-7). Solo se usa en la cópula y la normal
 *   truncada, donde ese error es despreciable frente al muestral.
 */

/** PRNG sembrado con salida uniforme en [0, 1). */
export function crearRng(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const A = [
  -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
  1.38357751867269e2, -3.066479806614716e1, 2.506628277459239,
];
const B = [
  -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
  6.680131188771972e1, -1.328068155288572e1,
];
const C = [
  -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
  -2.549732539343734, 4.374664141464968, 2.938163982698783,
];
const D = [
  7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996,
  3.754408661907416,
];
const P_BAJO = 0.02425;
const P_ALTO = 1 - P_BAJO;

/** Inversa de la CDF normal estándar (Acklam). Dominio abierto (0, 1). */
export function normalInv(p: number): number {
  if (!(p > 0 && p < 1)) {
    throw new RangeError(`normalInv: p=${p} fuera de (0, 1).`);
  }
  if (p < P_BAJO) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      ((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]
    ) / ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1);
  }
  if (p > P_ALTO) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(
      ((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]
    ) / ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return (
    ((((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) *
      q) /
    (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1)
  );
}

/** erf(x) — Abramowitz & Stegun 7.1.26, |error| <= 1.5e-7. */
function erf(x: number): number {
  const signo = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t -
      0.284496736) *
      t +
      0.254829592) *
      t *
      Math.exp(-ax * ax);
  return signo * y;
}

/** CDF normal estándar. */
export function normalCdf(x: number): number {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}
