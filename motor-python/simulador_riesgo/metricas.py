"""Simulador de Riesgo y Margen Exportador — Métricas de riesgo.

Context: Google Colab Free. Vectorizado; el tornado usa Spearman por
columna (k ~ 6 variables: costo O(k · n log n), trivial).
Dependencies: numpy, pandas, scipy.

Entregables exigidos por el documento de observaciones (en lugar de la
"campana de Gauss" a secas): probabilidad de pérdida, percentiles
P5/P10/P50/P90/P95, VaR y CVaR (pérdida esperada condicionada), TRM
crítica, sensibilidad tipo tornado y riesgo condicional por quintiles.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import stats

# Percentiles estándar del reporte (P10/P50/P90 + colas para VaR).
PERCENTILES_REPORTE: tuple[int, ...] = (1, 5, 10, 25, 50, 75, 90, 95, 99)
NIVEL_CONFIANZA_VAR = 0.95
N_QUINTILES = 5


def calcular_metricas(resultados: pd.DataFrame) -> dict:
    """Calcula el tablero de métricas de riesgo sobre la utilidad simulada.

    VaR al 95 % se reporta como la pérdida en el percentil 5 de la
    distribución de utilidad (convención: positivo = pérdida). CVaR es la
    pérdida esperada condicionada a estar en esa cola (expected
    shortfall), que captura la severidad de los escenarios malos y no
    solo su frecuencia.

    Args:
        resultados: Salida de modelo.calcular_resultados.

    Returns:
        Dict con métricas escalares (floats nativos, serializables a JSON
        para la fase de API). Claves principales: media, mediana,
        desviacion, prob_perdida, percentiles (dict), var_95, cvar_95,
        margen_mediano_pct, trm_critica_p50, trm_critica_p90,
        prob_utilidad_negativa_coherente.
    """
    utilidad = resultados["utilidad_cop"].to_numpy()
    percentiles_valores = np.percentile(utilidad, PERCENTILES_REPORTE)
    percentiles = {
        f"p{p}": float(v)
        for p, v in zip(PERCENTILES_REPORTE, percentiles_valores, strict=True)
    }
    alfa = 1.0 - NIVEL_CONFIANZA_VAR
    umbral_var = np.percentile(utilidad, alfa * 100.0)
    cola = utilidad[utilidad <= umbral_var]
    prob_perdida = float(np.mean(utilidad < 0.0))

    trm_critica = resultados["trm_critica"].to_numpy()
    trm_critica_valida = trm_critica[np.isfinite(trm_critica)]
    if trm_critica_valida.size == 0:
        trm_critica_p50 = trm_critica_p90 = float("nan")
    else:
        trm_critica_p50 = float(np.percentile(trm_critica_valida, 50))
        trm_critica_p90 = float(np.percentile(trm_critica_valida, 90))

    margen = resultados["margen_pct"].to_numpy()
    margen_valido = margen[np.isfinite(margen)]

    metricas = {
        "n_escenarios": int(utilidad.size),
        "media": float(np.mean(utilidad)),
        "mediana": float(np.median(utilidad)),
        "desviacion": float(np.std(utilidad)),
        "prob_perdida": prob_perdida,
        "prob_ganancia": float(np.mean(utilidad >= 0.0)),
        "percentiles": percentiles,
        "var_95": float(-umbral_var),
        "cvar_95": float(-np.mean(cola)) if cola.size else float("nan"),
        "margen_mediano_pct": (
            float(np.median(margen_valido)) if margen_valido.size
            else float("nan")
        ),
        "trm_critica_p50": trm_critica_p50,
        "trm_critica_p90": trm_critica_p90,
    }
    # Coherencia interna (el error del documento original — 0,5 % vs 12 %
    # de probabilidad de pérdida — es imposible aquí por construcción,
    # pero se verifica explícitamente: Trust but Verify).
    suma = metricas["prob_perdida"] + metricas["prob_ganancia"]
    if abs(suma - 1.0) > 1e-9:
        raise AssertionError(
            f"Incoherencia interna: P(pérdida)+P(ganancia)={suma:.12f} != 1."
        )
    return metricas


def calcular_tornado(
    resultados: pd.DataFrame,
    nombres_variables: list[str],
) -> pd.DataFrame:
    """Sensibilidad tipo tornado: |Spearman| de cada insumo vs. utilidad.

    La correlación de rango es robusta a no linealidades monótonas y no
    exige normalidad — coherente con marginales lognormal/PERT/discretas.
    Variables constantes (varianza cero) se reportan con rho = 0.

    Args:
        resultados: Salida del modelo (incluye insumos y utilidad_cop).
        nombres_variables: Insumos a evaluar (orden canónico del config).

    Returns:
        DataFrame ordenado por |rho| descendente con columnas
        ['variable', 'rho_spearman', 'abs_rho'].
    """
    utilidad = resultados["utilidad_cop"].to_numpy()
    filas: list[dict] = []
    for nombre in nombres_variables:
        valores = resultados[nombre].to_numpy()
        if np.isclose(np.std(valores), 0.0):
            rho = 0.0
        else:
            rho = float(stats.spearmanr(valores, utilidad).statistic)
        filas.append({"variable": nombre, "rho_spearman": rho,
                      "abs_rho": abs(rho)})
    tornado = pd.DataFrame(filas).sort_values(
        "abs_rho", ascending=False, ignore_index=True
    )
    return tornado


def riesgo_condicional_por_quintil(
    resultados: pd.DataFrame,
    variables: list[str],
) -> pd.DataFrame:
    """P(pérdida) condicionada al quintil de cada variable de entrada.

    Responde "¿dónde está concentrado el riesgo?" de forma verificable:
    si la probabilidad de pérdida en el quintil bajo del precio es 4x la
    del quintil alto, el precio es la palanca a asegurar. Sustituye la
    afirmación cualitativa de la propuesta original por evidencia
    simulada.

    Args:
        resultados: Salida del modelo.
        variables: Variables a condicionar (típicamente el top del
            tornado). Constantes se omiten (qcut no aplica).

    Returns:
        DataFrame largo con columnas ['variable', 'quintil',
        'prob_perdida', 'n'] (quintil 1 = valores bajos).
    """
    perdida = (resultados["utilidad_cop"] < 0).astype(float)
    bloques: list[pd.DataFrame] = []
    for nombre in variables:
        serie = resultados[nombre]
        if np.isclose(serie.std(), 0.0):
            continue
        quintiles = pd.qcut(serie, q=N_QUINTILES, labels=False,
                            duplicates="drop") + 1
        agregado = (
            pd.DataFrame({"quintil": quintiles, "perdida": perdida})
            .groupby("quintil", observed=True)["perdida"]
            .agg(prob_perdida="mean", n="size")
            .reset_index()
        )
        agregado.insert(0, "variable", nombre)
        bloques.append(agregado)
    if not bloques:
        return pd.DataFrame(
            columns=["variable", "quintil", "prob_perdida", "n"]
        )
    return pd.concat(bloques, ignore_index=True)
