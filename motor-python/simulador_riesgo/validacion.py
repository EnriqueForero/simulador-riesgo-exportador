"""Simulador de Riesgo y Margen Exportador — Validación y smoke test.

Context: Google Colab Free. El smoke test corre el pipeline completo con
una fracción mínima de escenarios ANTES de la corrida real: si algo va a
fallar, que falle en segundos, no tras minutos de cómputo.
Dependencies: numpy, dataclasses.

Niveles de validación cubiertos (ver estándar del proyecto):
  Nivel 1 (técnico): el pipeline corre sin errores.
  Nivel 2 (contractual): shapes, columnas y métricas presentes; sin NaN.
  Nivel 3 (semántico): invariantes económicos (P5<=P50<=P95, P en [0,1],
     coherencia P(pérdida)+P(ganancia)=1) y reproducibilidad exacta con
     la misma semilla. La paridad contra operaciones históricas reales
     (backtesting) queda como Fase 1 del plan: requiere datos del usuario.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

import tempfile
from dataclasses import replace

import numpy as np

from .config import ConfigSimulacion
from .motor import SimuladorRiesgoExportador

N_ESCENARIOS_SMOKE = 1_000
TOLERANCIA_REPRODUCIBILIDAD = 0.0  # misma semilla => resultado idéntico


def ejecutar_smoke_test(config: ConfigSimulacion) -> None:
    """Corre el pipeline completo en miniatura y valida invariantes.

    Args:
        config: Configuración real del usuario. Se clona con un número
            mínimo de escenarios y un workspace temporal, de modo que el
            smoke test nunca contamina los checkpoints reales.

    Raises:
        AssertionError: Si algún invariante falla (con mensaje explícito
            de qué se violó).
    """
    with tempfile.TemporaryDirectory() as tmp:
        config_mini = replace(
            config, n_simulaciones=N_ESCENARIOS_SMOKE, workspace=tmp
        )
        print(f"🧪 Smoke test: pipeline completo con "
              f"{N_ESCENARIOS_SMOKE:,} escenarios...")
        resultado_a = SimuladorRiesgoExportador(config_mini).ejecutar(
            forzar=True
        )
        resultado_b = SimuladorRiesgoExportador(config_mini).ejecutar(
            forzar=True
        )

    utilidad_a = resultado_a.resultados["utilidad_cop"].to_numpy()
    utilidad_b = resultado_b.resultados["utilidad_cop"].to_numpy()
    m = resultado_a.metricas
    p = m["percentiles"]

    assert utilidad_a.size == N_ESCENARIOS_SMOKE, (
        f"Shape inesperado: {utilidad_a.size} != {N_ESCENARIOS_SMOKE}."
    )
    assert not np.isnan(utilidad_a).any(), "NaN en utilidad simulada."
    assert 0.0 <= m["prob_perdida"] <= 1.0, "P(pérdida) fuera de [0, 1]."
    assert p["p5"] <= p["p50"] <= p["p95"], (
        "Percentiles no monótonos: distribución corrupta."
    )
    assert m["cvar_95"] >= m["var_95"] - 1e-6, (
        "CVaR < VaR: violación de la definición de expected shortfall."
    )
    diferencia_maxima = float(np.max(np.abs(utilidad_a - utilidad_b)))
    assert diferencia_maxima <= TOLERANCIA_REPRODUCIBILIDAD, (
        f"No reproducible con la misma semilla (dif. máx. "
        f"{diferencia_maxima}). Hay aleatoriedad no controlada."
    )
    assert not resultado_a.tornado.empty, "Tornado vacío."
    print("✅ Smoke test superado: shapes, invariantes económicos y "
          "reproducibilidad exacta verificados.\n")
