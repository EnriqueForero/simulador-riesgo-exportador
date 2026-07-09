/**
 * Paridad determinista de cuantiles: cada ppf del motor TS debe
 * reproducir los valores de scipy con error relativo < 1e-6 (1e-5 para
 * la normal truncada, cuya CDF usa una aproximación de erf documentada).
 * Estas funciones no tienen "tolerancia Monte Carlo": son matemática.
 */

import { describe, expect, it } from 'vitest';

import golden from '../src/golden/golden.json';
import { crearFuncionCuantil, paramsLognormal } from '../src/engine/quantiles';
import { normalInv } from '../src/engine/rng';
import type { VariableAleatoria } from '../src/engine/types';

type CasoCuantil = {
  parametros: Record<string, number | number[]>;
  u: number[];
  valores: number[];
  tolerancia_rel?: number;
};

const cuantiles = golden.cuantiles as Record<string, CasoCuantil>;

function errorRelativo(observado: number, esperado: number): number {
  const escala = Math.max(Math.abs(esperado), 1e-12);
  return Math.abs(observado - esperado) / escala;
}

function variableDe(
  distribucion: VariableAleatoria['distribucion'],
  parametros: Record<string, number | number[]>,
): VariableAleatoria {
  return {
    nombre: 'precio_usd_ton',
    distribucion,
    parametros,
    fuente: 'golden',
  };
}

describe('cuantiles vs scipy (goldens deterministas)', () => {
  it('normal estándar (Acklam)', () => {
    const caso = cuantiles.normal_estandar;
    caso.u.forEach((u, i) => {
      expect(errorRelativo(normalInv(u), caso.valores[i])).toBeLessThan(1e-6);
    });
  });

  const casosPpf: Array<{
    clave: string;
    distribucion: VariableAleatoria['distribucion'];
  }> = [
    { clave: 'normal_precio', distribucion: 'normal' },
    { clave: 'lognormal_precio', distribucion: 'lognormal' },
    { clave: 'lognormal_trm', distribucion: 'lognormal' },
    { clave: 'pert_flete', distribucion: 'pert' },
    { clave: 'beta_merma', distribucion: 'beta' },
    { clave: 'beta_extrema', distribucion: 'beta' },
    { clave: 'triangular_generica', distribucion: 'triangular' },
    { clave: 'uniforme_generica', distribucion: 'uniforme' },
    { clave: 'normal_truncada_trm', distribucion: 'normal_truncada' },
  ];

  for (const { clave, distribucion } of casosPpf) {
    it(clave, () => {
      const caso = cuantiles[clave];
      const tolerancia = caso.tolerancia_rel ?? 1e-6;
      const ppf = crearFuncionCuantil(variableDe(distribucion, caso.parametros));
      caso.u.forEach((u, i) => {
        expect(
          errorRelativo(ppf(u), caso.valores[i]),
          `${clave} en u=${u}`,
        ).toBeLessThan(tolerancia);
      });
    });
  }

  it('discreta (arancel): valores exactos', () => {
    const caso = cuantiles.discreta_arancel;
    const ppf = crearFuncionCuantil(
      variableDe('discreta', caso.parametros),
    );
    caso.u.forEach((u, i) => {
      expect(ppf(u)).toBe(caso.valores[i]);
    });
  });

  it('conversión lognormal media/desviación aritméticas', () => {
    const p = cuantiles.lognormal_precio.parametros as Record<string, number>;
    const { mu, sigma } = paramsLognormal(p.media, p.desviacion);
    expect(errorRelativo(mu, p.mu_log)).toBeLessThan(1e-12);
    expect(errorRelativo(sigma, p.sigma_log)).toBeLessThan(1e-12);
  });
});
