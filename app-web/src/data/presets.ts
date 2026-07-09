/**
 * Preset demo — espejo exacto de `simulador_riesgo/demo.py` (caso
 * ilustrativo: 20 ton de aguacate hass → EE. UU., DDP). Todos los
 * parámetros están marcados como ILUSTRATIVOS: calibrar con fuentes
 * reales antes de cualquier uso institucional.
 */

import type { ConfigSimulacion } from '../engine/types';

export const FUENTE_DEMO =
  'ILUSTRATIVO — calibrar con datos reales antes de uso';

export function configDemo(): ConfigSimulacion {
  return {
    ficha: {
      producto: 'Aguacate hass',
      mercadoDestino: 'Estados Unidos',
      incoterm: 'DDP',
      volumenTon: 20,
      costoProduccionCopTon: 5_500_000,
      costosFijosCop: 25_000_000,
      comisionPct: 0.03,
      plazoPagoDias: 60,
      tasaFinancieraEa: 0.18,
    },
    variables: {
      precio_usd_ton: {
        nombre: 'precio_usd_ton',
        distribucion: 'lognormal',
        parametros: { media: 2_500, desviacion: 300 },
        fuente: `${FUENTE_DEMO}; producción: serie propia / precios DANE`,
        unidad: 'USD/ton',
      },
      trm: {
        nombre: 'trm',
        distribucion: 'lognormal',
        parametros: { media: 4_100, desviacion: 250 },
        fuente:
          `${FUENTE_DEMO}; producción: bootstrap de la TRM oficial ` +
          `(Banco de la República)`,
        unidad: 'COP/USD',
      },
      flete_usd: {
        nombre: 'flete_usd',
        distribucion: 'pert',
        parametros: { minimo: 3_200, moda: 4_300, maximo: 7_500 },
        fuente: `${FUENTE_DEMO}; producción: cotizaciones navieras`,
        unidad: 'USD/envío',
      },
      seguro_usd: {
        nombre: 'seguro_usd',
        distribucion: 'constante',
        parametros: { valor: 350 },
        fuente: `${FUENTE_DEMO}; producción: póliza cotizada`,
        unidad: 'USD/envío',
      },
      merma_pct: {
        nombre: 'merma_pct',
        distribucion: 'beta',
        parametros: { alfa: 2, beta: 18, minimo: 0, maximo: 0.2 },
        fuente: `${FUENTE_DEMO}; producción: histórico de calidad propio`,
        unidad: 'fracción',
      },
      arancel_pct: {
        nombre: 'arancel_pct',
        distribucion: 'discreta',
        parametros: {
          valores: [0, 0.05, 0.1],
          probabilidades: [0.85, 0.1, 0.05],
        },
        fuente:
          `${FUENTE_DEMO}; producción: arancel vigente por subpartida ` +
          `(consulta DIAN) + escenarios de política`,
        unidad: 'fracción ad valorem',
      },
    },
    correlaciones: [{ a: 'precio_usd_ton', b: 'flete_usd', rho: 0.3 }],
    cobertura: null,
    nSimulaciones: 100_000,
    semilla: 42,
    umbralAlertaPerdida: 0.1,
  };
}
