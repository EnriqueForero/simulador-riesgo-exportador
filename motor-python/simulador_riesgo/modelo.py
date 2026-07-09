"""Simulador de Riesgo y Margen Exportador — Modelo financiero.

Context: Google Colab Free. 100 % vectorizado: opera sobre arreglos de
tamaño n_simulaciones sin bucles Python (regla de oro de rendimiento).
Dependencies: numpy, pandas.

Modelo v1 de utilidad de un envío de exportación:

    ingresos_usd  = precio_usd_ton * volumen_ton * (1 - merma_pct)
    costos_usd    = flete*[Incoterm] + seguro*[Incoterm]
                    + arancel_pct*ingresos_usd*[Incoterm]
                    + comision_pct*ingresos_usd
    exposicion    = ingresos_usd - costos_usd          (neta, en USD)
    trm_efectiva  = pct_cubierto*tasa_forward + (1-pct_cubierto)*trm
    costos_cop    = (costo_prod*vol + costos_fijos) * (1 + factor_financiero)
    utilidad_cop  = exposicion * trm_efectiva - costos_cop

Supuestos documentados (límites del modelo, no letra pequeña):
1. La base gravable del arancel se aproxima con el valor de la mercancía
   (ingresos_usd). En rigor es el valor en aduana según normativa del
   destino; v1 lo simplifica y lo declara.
2. El costo financiero es interés compuesto sobre los costos COP durante
   el plazo de pago (capital de trabajo), no sobre los ingresos, para
   evitar circularidad con la TRM.
3. Las reglas Incoterm son una simplificación de Incoterms® 2020 a cuatro
   términos marítimos frecuentes. No sustituyen asesoría aduanera.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

from typing import Optional

import numpy as np
import pandas as pd

from .config import (
    DIAS_ANIO,
    REGLAS_INCOTERM,
    CoberturaForward,
    FichaOperacion,
)


def calcular_resultados(
    muestras: pd.DataFrame,
    ficha: FichaOperacion,
    cobertura: Optional[CoberturaForward] = None,
) -> pd.DataFrame:
    """Evalúa el modelo financiero sobre todos los escenarios simulados.

    Args:
        muestras: DataFrame con una fila por escenario y las columnas
            canónicas (precio_usd_ton, trm, flete_usd, seguro_usd,
            merma_pct, arancel_pct).
        ficha: Parámetros determinísticos de la operación.
        cobertura: Cobertura forward opcional sobre la exposición neta.

    Returns:
        DataFrame con las muestras más las columnas calculadas:
        ingresos_usd, costos_usd, exposicion_usd, trm_efectiva,
        ingresos_cop, costos_cop, utilidad_cop, margen_pct y
        trm_critica (TRM de equilibrio por escenario; NaN si la
        exposición no es positiva o la cobertura es total).

    Raises:
        ValueError: Si faltan columnas canónicas en las muestras.
    """
    requeridas = {"precio_usd_ton", "trm", "flete_usd", "seguro_usd",
                  "merma_pct", "arancel_pct"}
    faltantes = requeridas - set(muestras.columns)
    if faltantes:
        raise ValueError(f"Faltan columnas en las muestras: {faltantes}.")

    precio = muestras["precio_usd_ton"].to_numpy()
    trm = muestras["trm"].to_numpy()
    flete = muestras["flete_usd"].to_numpy()
    seguro = muestras["seguro_usd"].to_numpy()
    merma = muestras["merma_pct"].to_numpy()
    arancel = muestras["arancel_pct"].to_numpy()

    reglas = REGLAS_INCOTERM[ficha.incoterm]
    ingresos_usd = precio * ficha.volumen_ton * (1.0 - merma)
    costos_usd = (
        (flete if reglas["paga_flete"] else 0.0)
        + (seguro if reglas["paga_seguro"] else 0.0)
        + (arancel * ingresos_usd if reglas["paga_arancel"] else 0.0)
        + ficha.comision_pct * ingresos_usd
    )
    costos_usd = np.broadcast_to(np.asarray(costos_usd, dtype=float),
                                 ingresos_usd.shape).copy()
    exposicion_usd = ingresos_usd - costos_usd

    if cobertura is None:
        pct_cub, tasa_fwd = 0.0, 0.0
        trm_efectiva = trm
    else:
        pct_cub, tasa_fwd = cobertura.pct_cubierto, cobertura.tasa_forward
        trm_efectiva = pct_cub * tasa_fwd + (1.0 - pct_cub) * trm

    factor_financiero = (
        (1.0 + ficha.tasa_financiera_ea) ** (ficha.plazo_pago_dias / DIAS_ANIO)
        - 1.0
    )
    costos_cop_base = (
        ficha.costo_produccion_cop_ton * ficha.volumen_ton
        + ficha.costos_fijos_cop
    )
    costos_cop = costos_cop_base * (1.0 + factor_financiero)

    ingresos_cop = ingresos_usd * trm_efectiva
    utilidad_cop = exposicion_usd * trm_efectiva - costos_cop
    with np.errstate(divide="ignore", invalid="ignore"):
        margen_pct = np.where(ingresos_cop > 0,
                              utilidad_cop / ingresos_cop, np.nan)

    # TRM crítica: la utilidad es afín en la TRM, así que la TRM de
    # equilibrio tiene solución analítica escenario a escenario:
    #   0 = expo*(pct*fwd + (1-pct)*trm*) - costos_cop
    #   trm* = (costos_cop/expo - pct*fwd) / (1 - pct)
    with np.errstate(divide="ignore", invalid="ignore"):
        if pct_cub >= 1.0:
            trm_critica = np.full_like(utilidad_cop, np.nan)
        else:
            trm_critica = np.where(
                exposicion_usd > 0,
                (costos_cop / exposicion_usd - pct_cub * tasa_fwd)
                / (1.0 - pct_cub),
                np.nan,
            )

    resultados = muestras.copy()
    resultados["ingresos_usd"] = ingresos_usd
    resultados["costos_usd"] = costos_usd
    resultados["exposicion_usd"] = exposicion_usd
    resultados["trm_efectiva"] = trm_efectiva
    resultados["ingresos_cop"] = ingresos_cop
    resultados["costos_cop"] = costos_cop
    resultados["utilidad_cop"] = utilidad_cop
    resultados["margen_pct"] = margen_pct
    resultados["trm_critica"] = trm_critica
    return resultados
