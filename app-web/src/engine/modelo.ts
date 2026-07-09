/**
 * Modelo financiero — puerto exacto de `modelo.py` v1.0.0.
 *
 *   ingresos_usd  = precio * volumen * (1 - merma)
 *   costos_usd    = flete·[Incoterm] + seguro·[Incoterm]
 *                   + arancel·ingresos·[Incoterm] + comisión·ingresos
 *   exposicion    = ingresos_usd - costos_usd
 *   trm_efectiva  = pct·forward + (1-pct)·trm
 *   costos_cop    = (prod·vol + fijos) · (1 + factor_financiero)
 *   utilidad_cop  = exposicion · trm_efectiva - costos_cop
 *
 * Supuestos idénticos y documentados en el paquete Python: base gravable
 * del arancel aproximada por el valor de la mercancía; costo financiero
 * compuesto sobre los costos COP (evita circularidad con la TRM);
 * Incoterms simplificados a FOB/CFR/CIF/DDP.
 */

import type {
  CoberturaForward,
  FichaOperacion,
  NombreVariable,
} from './types';
import { DIAS_ANIO, REGLAS_INCOTERM } from './types';

export interface ResultadosModelo {
  utilidadCop: Float64Array;
  ingresosCop: Float64Array;
  margenPct: Float64Array;
  trmCritica: Float64Array; // NaN cuando no está definida
  costosCop: number;
}

export function calcularResultados(
  muestras: Record<NombreVariable, Float64Array>,
  ficha: FichaOperacion,
  cobertura: CoberturaForward | null,
): ResultadosModelo {
  const n = muestras.precio_usd_ton.length;
  const reglas = REGLAS_INCOTERM[ficha.incoterm];

  const pctCub = cobertura ? cobertura.pctCubierto : 0;
  const tasaFwd = cobertura ? cobertura.tasaForward : 0;

  const factorFinanciero =
    (1 + ficha.tasaFinancieraEa) ** (ficha.plazoPagoDias / DIAS_ANIO) - 1;
  const costosCopBase =
    ficha.costoProduccionCopTon * ficha.volumenTon + ficha.costosFijosCop;
  const costosCop = costosCopBase * (1 + factorFinanciero);

  const utilidadCop = new Float64Array(n);
  const ingresosCop = new Float64Array(n);
  const margenPct = new Float64Array(n);
  const trmCritica = new Float64Array(n);

  const { precio_usd_ton, trm, flete_usd, seguro_usd, merma_pct, arancel_pct } =
    muestras;

  for (let i = 0; i < n; i += 1) {
    const ingresosUsd =
      precio_usd_ton[i] * ficha.volumenTon * (1 - merma_pct[i]);
    const costosUsd =
      (reglas.pagaFlete ? flete_usd[i] : 0) +
      (reglas.pagaSeguro ? seguro_usd[i] : 0) +
      (reglas.pagaArancel ? arancel_pct[i] * ingresosUsd : 0) +
      ficha.comisionPct * ingresosUsd;
    const exposicionUsd = ingresosUsd - costosUsd;
    const trmEfectiva = pctCub * tasaFwd + (1 - pctCub) * trm[i];

    ingresosCop[i] = ingresosUsd * trmEfectiva;
    utilidadCop[i] = exposicionUsd * trmEfectiva - costosCop;
    margenPct[i] =
      ingresosCop[i] > 0 ? utilidadCop[i] / ingresosCop[i] : NaN;

    // TRM crítica: solución analítica escenario a escenario (la utilidad
    // es afín en la TRM). NaN si exposición <= 0 o cobertura total.
    if (pctCub >= 1 || exposicionUsd <= 0) {
      trmCritica[i] = NaN;
    } else {
      trmCritica[i] =
        (costosCop / exposicionUsd - pctCub * tasaFwd) / (1 - pctCub);
    }
  }

  return { utilidadCop, ingresosCop, margenPct, trmCritica, costosCop };
}
