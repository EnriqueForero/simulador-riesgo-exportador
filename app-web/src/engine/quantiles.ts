/**
 * Fábrica de funciones cuantil — puerto fiel de `distribuciones.py`.
 *
 * Cada VariableAleatoria se traduce a su ppf (inversa de la CDF). El motor
 * genera uniformes correlacionadas vía cópula gaussiana y las transforma
 * con estas funciones (transformada inversa), lo que permite marginales
 * arbitrarias con dependencia declarada.
 *
 * La cuantil Beta (base de `beta` y `pert`) usa
 * @stdlib/stats-base-dists-beta-quantile: numérica probada, verificada
 * aquí contra scipy en los golden tests (error relativo < 1e-6).
 */

import betaQuantile from '@stdlib/stats-base-dists-beta-quantile';

import { normalCdf, normalInv } from './rng';
import type { VariableAleatoria } from './types';

export type FuncionCuantil = (u: number) => number;

function num(p: Record<string, number | number[]>, clave: string): number {
  const v = p[clave];
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw new Error(`Parámetro numérico faltante o inválido: '${clave}'.`);
  }
  return v;
}

function arr(p: Record<string, number | number[]>, clave: string): number[] {
  const v = p[clave];
  if (!Array.isArray(v) || v.length === 0) {
    throw new Error(`Parámetro de lista faltante o vacío: '${clave}'.`);
  }
  return v as number[];
}

/**
 * Convierte media y desviación ARITMÉTICAS a parámetros log-espacio
 * (idéntico a `_params_lognormal` en Python).
 */
export function paramsLognormal(
  media: number,
  desviacion: number,
): { mu: number; sigma: number } {
  const sigma2 = Math.log(1 + (desviacion / media) ** 2);
  return { mu: Math.log(media) - sigma2 / 2, sigma: Math.sqrt(sigma2) };
}

export function crearFuncionCuantil(
  variable: VariableAleatoria,
): FuncionCuantil {
  const p = variable.parametros;

  switch (variable.distribucion) {
    case 'constante': {
      const valor = num(p, 'valor');
      return () => valor;
    }
    case 'normal': {
      const media = num(p, 'media');
      const desv = num(p, 'desviacion');
      return (u) => media + desv * normalInv(u);
    }
    case 'normal_truncada': {
      const media = num(p, 'media');
      const desv = num(p, 'desviacion');
      const a = (num(p, 'minimo') - media) / desv;
      const b = (num(p, 'maximo') - media) / desv;
      const cdfA = normalCdf(a);
      const cdfB = normalCdf(b);
      return (u) => media + desv * normalInv(cdfA + u * (cdfB - cdfA));
    }
    case 'lognormal': {
      const { mu, sigma } = paramsLognormal(
        num(p, 'media'),
        num(p, 'desviacion'),
      );
      return (u) => Math.exp(mu + sigma * normalInv(u));
    }
    case 'triangular': {
      const min = num(p, 'minimo');
      const moda = num(p, 'moda');
      const max = num(p, 'maximo');
      const rango = max - min;
      const fc = (moda - min) / rango;
      return (u) =>
        u < fc
          ? min + Math.sqrt(u * rango * (moda - min))
          : max - Math.sqrt((1 - u) * rango * (max - moda));
    }
    case 'pert': {
      const min = num(p, 'minimo');
      const moda = num(p, 'moda');
      const max = num(p, 'maximo');
      const rango = max - min;
      const alfa = 1 + (4 * (moda - min)) / rango;
      const beta = 1 + (4 * (max - moda)) / rango;
      return (u) => min + rango * betaQuantile(u, alfa, beta);
    }
    case 'beta': {
      const alfa = num(p, 'alfa');
      const beta = num(p, 'beta');
      const min = num(p, 'minimo');
      const rango = num(p, 'maximo') - min;
      return (u) => min + rango * betaQuantile(u, alfa, beta);
    }
    case 'uniforme': {
      const min = num(p, 'minimo');
      const rango = num(p, 'maximo') - min;
      return (u) => min + rango * u;
    }
    case 'discreta': {
      const valores = arr(p, 'valores');
      const probs = arr(p, 'probabilidades');
      const acumulada: number[] = [];
      let suma = 0;
      for (const pr of probs) {
        suma += pr;
        acumulada.push(suma);
      }
      return (u) => {
        for (let i = 0; i < acumulada.length; i += 1) {
          if (u <= acumulada[i]) return valores[i];
        }
        return valores[valores.length - 1];
      };
    }
    case 'bootstrap': {
      const datos = [...arr(p, 'datos')].sort((x, y) => x - y);
      // Cuantil empírico con interpolación lineal (np.quantile 'linear').
      return (u) => cuantilLineal(datos, u);
    }
    default:
      throw new Error(
        `Distribución '${variable.distribucion}' sin implementación.`,
      );
  }
}

/**
 * Cuantil con interpolación lineal sobre datos YA ordenados — idéntico al
 * método 'linear' de numpy (el que usa el paquete Python).
 */
export function cuantilLineal(ordenados: number[], q: number): number {
  const n = ordenados.length;
  if (n === 0) return NaN;
  if (n === 1) return ordenados[0];
  const pos = q * (n - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(lo + 1, n - 1);
  const frac = pos - lo;
  return ordenados[lo] + frac * (ordenados[hi] - ordenados[lo]);
}
