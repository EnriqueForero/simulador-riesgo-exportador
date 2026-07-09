/**
 * Métricas de riesgo — puerto de `metricas.py` v1.0.0.
 *
 * Percentiles con interpolación lineal (método por defecto de numpy),
 * VaR/CVaR al 95 %, tornado por correlación de Spearman (rangos promedio
 * para empates, como scipy) y P(pérdida) condicional por quintiles
 * (bordes por cuantiles con deduplicación, semántica de pd.qcut con
 * duplicates='drop').
 */

import { cuantilLineal } from './quantiles';
import type {
  FilaQuintil,
  FilaTornado,
  Metricas,
  NombreVariable,
  Percentiles,
} from './types';

const NIVEL_VAR = 0.95;
const N_QUINTILES = 5;
export const PERCENTILES_REPORTE = [1, 5, 10, 25, 50, 75, 90, 95, 99] as const;

function filtrarFinitos(a: Float64Array): number[] {
  const salida: number[] = [];
  for (let i = 0; i < a.length; i += 1) {
    if (Number.isFinite(a[i])) salida.push(a[i]);
  }
  return salida;
}

export function calcularMetricas(
  utilidad: Float64Array,
  margenPct: Float64Array,
  trmCritica: Float64Array,
): Metricas {
  const n = utilidad.length;
  const ordenada = Float64Array.from(utilidad).sort();
  const lista = Array.from(ordenada);

  const percentiles = Object.fromEntries(
    PERCENTILES_REPORTE.map((p) => [`p${p}`, cuantilLineal(lista, p / 100)]),
  ) as unknown as Percentiles;

  let suma = 0;
  let perdidas = 0;
  for (let i = 0; i < n; i += 1) {
    suma += utilidad[i];
    if (utilidad[i] < 0) perdidas += 1;
  }
  const media = suma / n;
  let sumaCuadrados = 0;
  for (let i = 0; i < n; i += 1) {
    sumaCuadrados += (utilidad[i] - media) ** 2;
  }

  const umbralVar = cuantilLineal(lista, 1 - NIVEL_VAR);
  let sumaCola = 0;
  let nCola = 0;
  for (let i = 0; i < n && ordenada[i] <= umbralVar; i += 1) {
    sumaCola += ordenada[i];
    nCola += 1;
  }

  const probPerdida = perdidas / n;
  const probGanancia = (n - perdidas) / n;
  // Coherencia interna (Trust but Verify — el error "0,5 % vs 12 %" de la
  // propuesta original es imposible por construcción, y aun así se verifica).
  if (Math.abs(probPerdida + probGanancia - 1) > 1e-9) {
    throw new Error('Incoherencia interna: P(pérdida)+P(ganancia) != 1.');
  }

  const margenValido = filtrarFinitos(margenPct).sort((a, b) => a - b);
  const trmValida = filtrarFinitos(trmCritica).sort((a, b) => a - b);

  return {
    nEscenarios: n,
    media,
    mediana: cuantilLineal(lista, 0.5),
    desviacion: Math.sqrt(sumaCuadrados / n),
    probPerdida,
    probGanancia,
    percentiles,
    var95: -umbralVar,
    cvar95: nCola > 0 ? -(sumaCola / nCola) : NaN,
    margenMedianoPct:
      margenValido.length > 0 ? cuantilLineal(margenValido, 0.5) : NaN,
    trmCriticaP50:
      trmValida.length > 0 ? cuantilLineal(trmValida, 0.5) : null,
    trmCriticaP90:
      trmValida.length > 0 ? cuantilLineal(trmValida, 0.9) : null,
  };
}

/** Rangos promedio para empates (misma convención que scipy.stats). */
export function rangosPromedio(valores: ArrayLike<number>): Float64Array {
  const n = valores.length;
  const indices = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => (valores[a] as number) - (valores[b] as number),
  );
  const rangos = new Float64Array(n);
  let i = 0;
  while (i < n) {
    let j = i;
    while (
      j + 1 < n &&
      valores[indices[j + 1]] === valores[indices[i]]
    ) {
      j += 1;
    }
    const rangoMedio = (i + j) / 2 + 1; // rangos 1..n
    for (let t = i; t <= j; t += 1) rangos[indices[t]] = rangoMedio;
    i = j + 1;
  }
  return rangos;
}

function pearson(x: Float64Array, y: Float64Array): number {
  const n = x.length;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i += 1) {
    sx += x[i];
    sy += y[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  const denominador = Math.sqrt(sxx * syy);
  return denominador === 0 ? 0 : sxy / denominador;
}

/** Spearman = Pearson sobre rangos promedio. */
export function spearman(
  x: ArrayLike<number>,
  y: ArrayLike<number>,
): number {
  return pearson(rangosPromedio(x), rangosPromedio(y));
}

export function calcularTornado(
  muestras: Record<NombreVariable, Float64Array>,
  utilidad: Float64Array,
  nombres: NombreVariable[],
): FilaTornado[] {
  const rangosUtilidad = rangosPromedio(utilidad);
  const filas: FilaTornado[] = nombres.map((nombre) => {
    const valores = muestras[nombre];
    let constante = true;
    for (let i = 1; i < valores.length && constante; i += 1) {
      if (valores[i] !== valores[0]) constante = false;
    }
    const rho = constante
      ? 0
      : pearson(rangosPromedio(valores), rangosUtilidad);
    return { variable: nombre, rhoSpearman: rho, absRho: Math.abs(rho) };
  });
  return filas.sort((a, b) => b.absRho - a.absRho);
}

/**
 * P(pérdida) por quintil de cada variable — semántica de pd.qcut con
 * duplicates='drop': bordes por cuantiles, deduplicados; intervalos
 * (a, b] con el primer borde inclusivo.
 */
export function riesgoCondicionalPorQuintil(
  muestras: Record<NombreVariable, Float64Array>,
  utilidad: Float64Array,
  variables: NombreVariable[],
): FilaQuintil[] {
  const filas: FilaQuintil[] = [];
  for (const nombre of variables) {
    const valores = muestras[nombre];
    const ordenados = Array.from(valores).sort((a, b) => a - b);
    if (ordenados[0] === ordenados[ordenados.length - 1]) continue; // constante

    const bordesCrudos = Array.from({ length: N_QUINTILES + 1 }, (_, i) =>
      cuantilLineal(ordenados, i / N_QUINTILES),
    );
    const bordes = bordesCrudos.filter(
      (b, i) => i === 0 || b > bordesCrudos[i - 1],
    );
    const nBins = bordes.length - 1;
    if (nBins < 2) continue;

    const perdidasPorBin = new Float64Array(nBins);
    const conteoPorBin = new Float64Array(nBins);
    for (let i = 0; i < valores.length; i += 1) {
      const v = valores[i];
      let bin = nBins - 1;
      for (let b = 1; b < bordes.length; b += 1) {
        if (v <= bordes[b]) {
          bin = b - 1;
          break;
        }
      }
      conteoPorBin[bin] += 1;
      if (utilidad[i] < 0) perdidasPorBin[bin] += 1;
    }
    for (let b = 0; b < nBins; b += 1) {
      if (conteoPorBin[b] === 0) continue;
      filas.push({
        variable: nombre,
        quintil: b + 1,
        probPerdida: perdidasPorBin[b] / conteoPorBin[b],
        n: conteoPorBin[b],
      });
    }
  }
  return filas;
}
