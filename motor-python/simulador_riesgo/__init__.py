"""Simulador de Riesgo y Margen Exportador — API pública del paquete.

Motor Monte Carlo para evaluar la distribución de utilidad de una
operación de exportación bajo incertidumbre (precio, TRM, flete, merma,
escenarios arancelarios), con correlaciones vía cópula gaussiana,
métricas de riesgo (P(pérdida), P10/P50/P90, VaR/CVaR, TRM crítica),
sensibilidad tipo tornado y reporte ejecutivo con límites explícitos.

Reposiciona la propuesta original "Exporta Seguro" según el análisis
crítico: no vende "probabilidad de éxito exportador"; estima "margen bajo
incertidumbre" con supuestos trazables.

Uso mínimo:
    >>> from simulador_riesgo import (ConfigSimulacion, FichaOperacion,
    ...     VariableAleatoria, SimuladorRiesgoExportador,
    ...     ejecutar_smoke_test, generar_reporte_ejecutivo)

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from .config import (
    REGLAS_INCOTERM,
    VERSION_MODELO,
    CoberturaForward,
    ConfigSimulacion,
    FichaOperacion,
    VariableAleatoria,
)
from .metricas import (
    calcular_metricas,
    calcular_tornado,
    riesgo_condicional_por_quintil,
)
from .modelo import calcular_resultados
from .motor import ResultadoSimulacion, SimuladorRiesgoExportador
from .reportes import (
    figura_distribucion,
    figura_riesgo_condicional,
    figura_tornado,
    generar_reporte_ejecutivo,
)
from .validacion import ejecutar_smoke_test

__version__ = VERSION_MODELO

__all__ = [
    "REGLAS_INCOTERM",
    "VERSION_MODELO",
    "CoberturaForward",
    "ConfigSimulacion",
    "FichaOperacion",
    "ResultadoSimulacion",
    "SimuladorRiesgoExportador",
    "VariableAleatoria",
    "calcular_metricas",
    "calcular_resultados",
    "calcular_tornado",
    "ejecutar_smoke_test",
    "figura_distribucion",
    "figura_riesgo_condicional",
    "figura_tornado",
    "generar_reporte_ejecutivo",
    "riesgo_condicional_por_quintil",
]
