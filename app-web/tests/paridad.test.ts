/**
 * Paridad estadística contra el motor Python y comportamiento del modelo.
 *
 * Los goldens de métricas provienen del paquete `simulador_riesgo`
 * (Python/scipy) con 1.000.000 de escenarios. El motor TS usa su propio
 * RNG, así que la comparación es dentro de tolerancias de error muestral
 * (n_js = 300.000): holgadas frente al ruido Monte Carlo (~4-6 errores
 * estándar), estrictas frente a errores de modelo (que se manifiestan en
 * puntos porcentuales, no en décimas).
 */

import { describe, expect, it } from 'vitest';

import golden from '../src/golden/golden.json';
import { configDemo } from '../src/data/presets';
import { ejecutarSimulacion } from '../src/engine/simulador';
import type {
  ConfigSimulacion,
  ResultadoSimulacion,
  VariableAleatoria,
} from '../src/engine/types';

const N_PARIDAD = 300_000;

type GoldenMetricas = {
  prob_perdida: number;
  media: number;
  mediana: number;
  p5: number;
  p10: number;
  p90: number;
  p95: number;
  var_95: number;
  cvar_95: number;
  margen_mediano_pct: number;
  trm_critica_p50: number;
  tornado: Record<string, number>;
};

const metricasGolden = golden.metricas as Record<string, GoldenMetricas>;

function relativo(a: number, b: number): number {
  return Math.abs(a - b) / Math.max(Math.abs(b), 1e-9);
}

function correr(config: ConfigSimulacion): ResultadoSimulacion {
  return ejecutarSimulacion({ ...config, nSimulaciones: N_PARIDAD });
}

function verificarParidad(
  resultado: ResultadoSimulacion,
  esperado: GoldenMetricas,
): void {
  const m = resultado.metricas;
  expect(Math.abs(m.probPerdida - esperado.prob_perdida)).toBeLessThan(0.006);
  expect(relativo(m.media, esperado.media)).toBeLessThan(0.015);
  expect(relativo(m.mediana, esperado.mediana)).toBeLessThan(0.015);
  expect(relativo(m.percentiles.p90, esperado.p90)).toBeLessThan(0.02);
  expect(relativo(m.percentiles.p95, esperado.p95)).toBeLessThan(0.02);
  // Colas (VaR/CVaR): la tolerancia relativa es engañosa cuando el P5 cae
  // cerca de cero (denominador diminuto), así que se compara en absoluto
  // escalado a la amplitud de la distribución (P95 - P5).
  const rango = esperado.p95 - esperado.p5;
  expect(Math.abs(m.var95 - esperado.var_95)).toBeLessThan(0.02 * rango);
  expect(Math.abs(m.cvar95 - esperado.cvar_95)).toBeLessThan(0.025 * rango);
  expect(
    Math.abs(m.margenMedianoPct - esperado.margen_mediano_pct),
  ).toBeLessThan(0.005);
  if (Number.isFinite(esperado.trm_critica_p50)) {
    expect(relativo(m.trmCriticaP50 ?? NaN, esperado.trm_critica_p50))
      .toBeLessThan(0.01);
  }
  // Tornado: el ordenamiento de sensibilidades debe coincidir en signo y
  // magnitud (tolerancia absoluta 0.05 en rho de Spearman).
  for (const fila of resultado.tornado) {
    const rhoPython = esperado.tornado[fila.variable];
    expect(
      Math.abs(fila.rhoSpearman - rhoPython),
      `rho(${fila.variable})`,
    ).toBeLessThan(0.05);
  }
}

describe('paridad estadística TS vs Python (goldens 1M)', () => {
  it('caso demo DDP', () => {
    verificarParidad(correr(configDemo()), metricasGolden.demo_ddp);
  });

  it('caso demo FOB', () => {
    const config = configDemo();
    config.ficha.incoterm = 'FOB';
    verificarParidad(correr(config), metricasGolden.demo_fob);
  });

  it('caso demo con cobertura total', () => {
    const config = configDemo();
    config.cobertura = { pctCubierto: 1, tasaForward: 4_100 };
    verificarParidad(
      correr(config),
      metricasGolden.demo_cobertura_total,
    );
  });

  it('caso café CIF (segunda economía, dos correlaciones)', () => {
    const config = configDemo();
    config.ficha = {
      producto: 'Café verde',
      mercadoDestino: 'Alemania',
      incoterm: 'CIF',
      volumenTon: 18,
      costoProduccionCopTon: 11_000_000,
      costosFijosCop: 32_000_000,
      comisionPct: 0.02,
      plazoPagoDias: 45,
      tasaFinancieraEa: 0.16,
    };
    config.variables.precio_usd_ton = {
      nombre: 'precio_usd_ton',
      distribucion: 'lognormal',
      parametros: { media: 4_600, desviacion: 700 },
      fuente: 'golden',
    };
    config.variables.flete_usd = {
      nombre: 'flete_usd',
      distribucion: 'triangular',
      parametros: { minimo: 2_800, moda: 3_600, maximo: 6_000 },
      fuente: 'golden',
    };
    config.correlaciones = [
      { a: 'precio_usd_ton', b: 'flete_usd', rho: 0.3 },
      { a: 'trm', b: 'precio_usd_ton', rho: -0.2 },
    ];
    verificarParidad(correr(config), metricasGolden.cafe_cif);
  });
});

describe('comportamiento del modelo (espejo de tests Python)', () => {
  it('rechaza el arancel ~ Normal (error de la propuesta original)', () => {
    const config = configDemo();
    config.nSimulaciones = 20_000;
    config.variables.arancel_pct = {
      nombre: 'arancel_pct',
      distribucion: 'normal',
      parametros: { media: 0.05, desviacion: 0.02 },
      fuente: 'reproduce el error de la propuesta original',
    } as VariableAleatoria;
    expect(() => ejecutarSimulacion(config)).toThrowError(/arancel_pct/);
  });

  it('con cobertura total, la TRM simulada es irrelevante', () => {
    const config = configDemo();
    config.nSimulaciones = 50_000;
    config.cobertura = { pctCubierto: 1, tasaForward: 4_100 };
    const resultado = ejecutarSimulacion(config);
    const rhoTrm = resultado.tornado.find((f) => f.variable === 'trm');
    expect(Math.abs(rhoTrm!.rhoSpearman)).toBeLessThan(0.05);
    expect(resultado.metricas.trmCriticaP50).toBeNull();
  });

  it('bajo FOB el arancel no afecta y el flete solo por correlación', () => {
    const config = configDemo();
    config.nSimulaciones = 50_000;
    config.ficha.incoterm = 'FOB';
    const resultado = ejecutarSimulacion(config);
    const porNombre = Object.fromEntries(
      resultado.tornado.map((f) => [f.variable, f.rhoSpearman]),
    );
    expect(Math.abs(porNombre.arancel_pct)).toBeLessThan(0.05);
    expect(Math.abs(porNombre.flete_usd)).toBeLessThan(0.45);
  });

  it('correlaciones incompatibles fallan con mensaje claro', () => {
    const config = configDemo();
    config.correlaciones = [
      { a: 'precio_usd_ton', b: 'flete_usd', rho: 0.9 },
      { a: 'precio_usd_ton', b: 'trm', rho: 0.9 },
      { a: 'flete_usd', b: 'trm', rho: -0.9 },
    ];
    expect(() => ejecutarSimulacion(config)).toThrowError(
      /definida-positiva/,
    );
  });

  it('reproducibilidad exacta con la misma semilla', () => {
    const config = configDemo();
    config.nSimulaciones = 20_000;
    const a = ejecutarSimulacion(config);
    const b = ejecutarSimulacion(config);
    expect(a.metricas.media).toBe(b.metricas.media);
    expect(a.metricas.probPerdida).toBe(b.metricas.probPerdida);
    expect(a.metricas.percentiles.p95).toBe(b.metricas.percentiles.p95);
  });
});
