/**
 * Orquestador — puerto de `motor.py`: valida → muestrea (cópula
 * gaussiana) → verifica rangos → modelo → métricas → agregados para la UI.
 *
 * Nota de paridad: el RNG es propio (mulberry32 + inversa normal), no el
 * PCG64 de numpy, así que la paridad con Python es ESTADÍSTICA, no bit a
 * bit: mismas distribuciones, mismas fórmulas, métricas iguales dentro
 * del error muestral. Los tests de paridad (tests/paridad.test.ts) lo
 * verifican contra goldens de 1.000.000 de escenarios generados por el
 * paquete Python.
 */

import { cholesky, construirMatrizCorrelacion, nombresOrdenados } from './linalg';
import { calcularResultados } from './modelo';
import {
  calcularMetricas,
  calcularTornado,
  riesgoCondicionalPorQuintil,
} from './metricas';
import { crearFuncionCuantil } from './quantiles';
import { crearRng, normalCdf, normalInv } from './rng';
import type {
  ConfigSimulacion,
  NombreVariable,
  ResultadoSimulacion,
} from './types';
import { VERSION_MODELO } from './types';
import { validarConfig, validarMuestras } from './validacion';

const EPSILON_U = 1e-10;
const BINS_HISTOGRAMA = 60;
const PUNTOS_EXCEDENCIA = 400;

function muestrear(
  config: ConfigSimulacion,
): Record<NombreVariable, Float64Array> {
  const nombres = nombresOrdenados() as NombreVariable[];
  const k = nombres.length;
  const n = config.nSimulaciones;
  const l = cholesky(construirMatrizCorrelacion(config));
  const rng = crearRng(config.semilla);
  const ppfs = nombres.map((nombre) =>
    crearFuncionCuantil(config.variables[nombre]),
  );

  const columnas = nombres.map(() => new Float64Array(n));
  const z = new Float64Array(k);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < k; j += 1) {
      let u = rng();
      if (u < EPSILON_U) u = EPSILON_U;
      z[j] = normalInv(u);
    }
    // z_correlacionada = L · z  (triangular inferior: suma hasta j)
    for (let j = k - 1; j >= 0; j -= 1) {
      let acumulado = 0;
      for (let t = 0; t <= j; t += 1) acumulado += l[j][t] * z[t];
      let u = normalCdf(acumulado);
      if (u < EPSILON_U) u = EPSILON_U;
      if (u > 1 - EPSILON_U) u = 1 - EPSILON_U;
      columnas[j][i] = ppfs[j](u);
    }
  }
  return Object.fromEntries(
    nombres.map((nombre, j) => [nombre, columnas[j]]),
  ) as Record<NombreVariable, Float64Array>;
}

function histograma(
  utilidad: Float64Array,
): { conteos: number[]; bordes: number[] } {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < utilidad.length; i += 1) {
    if (utilidad[i] < min) min = utilidad[i];
    if (utilidad[i] > max) max = utilidad[i];
  }
  if (min === max) max = min + 1;
  const ancho = (max - min) / BINS_HISTOGRAMA;
  const conteos = new Array<number>(BINS_HISTOGRAMA).fill(0);
  for (let i = 0; i < utilidad.length; i += 1) {
    let bin = Math.floor((utilidad[i] - min) / ancho);
    if (bin >= BINS_HISTOGRAMA) bin = BINS_HISTOGRAMA - 1;
    conteos[bin] += 1;
  }
  const bordes = Array.from(
    { length: BINS_HISTOGRAMA + 1 },
    (_, i) => min + i * ancho,
  );
  return { conteos, bordes };
}

function curvaExcedencia(
  utilidad: Float64Array,
): { x: number[]; p: number[] } {
  const ordenada = Float64Array.from(utilidad).sort();
  const n = ordenada.length;
  const paso = Math.max(1, Math.floor(n / PUNTOS_EXCEDENCIA));
  const x: number[] = [];
  const p: number[] = [];
  for (let i = 0; i < n; i += paso) {
    x.push(ordenada[i]);
    p.push(1 - (i + 1) / n);
  }
  x.push(ordenada[n - 1]);
  p.push(0);
  return { x, p };
}

/** Ejecuta el pipeline completo. Lanza Error con mensaje en español ante
 *  configuración inválida o distribuciones económicamente inadecuadas. */
export function ejecutarSimulacion(
  config: ConfigSimulacion,
): ResultadoSimulacion {
  const inicio = performance.now();
  validarConfig(config);

  const muestras = muestrear(config);
  validarMuestras(muestras);

  const { utilidadCop, margenPct, trmCritica } = calcularResultados(
    muestras,
    config.ficha,
    config.cobertura,
  );

  const metricas = calcularMetricas(utilidadCop, margenPct, trmCritica);
  const nombres = nombresOrdenados() as NombreVariable[];
  const tornado = calcularTornado(muestras, utilidadCop, nombres);
  const variablesConEfecto = tornado
    .filter((f) => f.absRho > 0)
    .map((f) => f.variable);
  const riesgoCondicional = riesgoCondicionalPorQuintil(
    muestras,
    utilidadCop,
    variablesConEfecto,
  );

  return {
    metricas,
    tornado,
    riesgoCondicional,
    histograma: histograma(utilidadCop),
    excedencia: curvaExcedencia(utilidadCop),
    metadatos: {
      versionModelo: VERSION_MODELO,
      timestampIso: new Date().toISOString(),
      semilla: config.semilla,
      nSimulaciones: config.nSimulaciones,
      incoterm: config.ficha.incoterm,
      producto: config.ficha.producto,
      mercadoDestino: config.ficha.mercadoDestino,
      cobertura: config.cobertura,
      fuentes: Object.fromEntries(
        Object.values(config.variables).map((v) => [v.nombre, v.fuente]),
      ),
      correlaciones: config.correlaciones,
    },
    duracionMs: performance.now() - inicio,
  };
}
