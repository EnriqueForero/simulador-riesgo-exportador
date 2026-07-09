"""Simulador de Riesgo y Margen Exportador — Motor de simulación.

Context: Google Colab Free (~12 GB RAM). Huella de memoria: n x k floats
(1 M escenarios x 15 columnas x 8 bytes ~ 120 MB) — muy por debajo del
límite. Todo vectorizado.
Dependencies: numpy, scipy, pandas, pyarrow (checkpoints parquet).

Orquesta el pipeline completo: pre-flight -> muestreo con cópula gaussiana
-> validación post-muestreo -> modelo financiero -> métricas -> checkpoint
parquet + metadatos JSON (auditabilidad de cada corrida).

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from scipy import stats

from .config import (
    EPSILON_UNIFORME,
    MIN_SIMULACIONES_CONFIABLE,
    VERSION_MODELO,
    ConfigSimulacion,
)
from .distribuciones import crear_funcion_cuantil
from .metricas import (
    calcular_metricas,
    calcular_tornado,
    riesgo_condicional_por_quintil,
)
from .modelo import calcular_resultados

# Rangos económicos admisibles post-muestreo. Si una distribución mal
# elegida produce valores fuera de rango (p. ej. precios negativos por una
# Normal ancha), el motor FALLA con mensaje pedagógico en vez de simular
# basura con apariencia científica.
RANGOS_VALIDOS: dict[str, tuple[float, float, str]] = {
    "precio_usd_ton": (0.0, np.inf, "use lognormal o normal_truncada"),
    "trm": (0.0, np.inf, "use lognormal, bootstrap o normal_truncada"),
    "flete_usd": (0.0, np.inf, "use pert, lognormal o triangular"),
    "seguro_usd": (0.0, np.inf, "use constante, pert o triangular"),
    "merma_pct": (0.0, 1.0, "use beta o uniforme acotada en [0, 1)"),
    "arancel_pct": (0.0, 1.0, "use 'discreta' con escenarios de política"),
}


@dataclass
class ResultadoSimulacion:
    """Resultado completo de una corrida, serializable para la fase API.

    Attributes:
        resultados: DataFrame escenario a escenario (insumos + utilidad).
        metricas: Tablero escalar de riesgo (ver metricas.py).
        tornado: Sensibilidad por variable.
        riesgo_condicional: P(pérdida) por quintil de cada insumo.
        metadatos: Parámetros exactos de la corrida (auditoría).
        duracion_segundos: Tiempo de cómputo del pipeline.
    """

    resultados: pd.DataFrame
    metricas: dict
    tornado: pd.DataFrame
    riesgo_condicional: pd.DataFrame
    metadatos: dict = field(default_factory=dict)
    duracion_segundos: float = 0.0

    def to_dict(self) -> dict:
        """Serializa métricas y sensibilidad a dict apto para JSON/API.

        Los escenarios crudos NO se serializan (payload de MB hacia el
        navegador sería un antipatrón); la app React consumirá este
        resumen más el histograma pre-agregado.

        Returns:
            Dict listo para json.dumps.
        """
        utilidad = self.resultados["utilidad_cop"].to_numpy()
        conteos, bordes = np.histogram(utilidad, bins=60)
        return {
            "metricas": self.metricas,
            "tornado": self.tornado.to_dict(orient="records"),
            "riesgo_condicional": self.riesgo_condicional.to_dict(
                orient="records"
            ),
            "histograma": {
                "conteos": conteos.tolist(),
                "bordes": bordes.tolist(),
            },
            "metadatos": self.metadatos,
            "duracion_segundos": self.duracion_segundos,
        }


class SimuladorRiesgoExportador:
    """Pipeline Monte Carlo para el riesgo de una operación de exportación.

    Uso:
        >>> sim = SimuladorRiesgoExportador(config)
        >>> resultado = sim.ejecutar()

    El método ejecutar es cache-aside: si existe un checkpoint parquet de
    una configuración idéntica (mismo hash), lo reutiliza; con
    forzar=True re-simula (usar cuando cambió la lógica, no los datos).
    """

    def __init__(self, config: ConfigSimulacion) -> None:
        """Inicializa el simulador y ejecuta el pre-flight.

        Args:
            config: Configuración completa ya validada por sus dataclasses.
        """
        self.config = config
        self._preflight()

    # ------------------------------------------------------------------
    # Pre-flight: validar TODO antes de la operación costosa.
    # ------------------------------------------------------------------
    def _preflight(self) -> None:
        """Valida rutas y advierte sobre parámetros límite (Fail Fast)."""
        ws = self.config.ruta_workspace
        ws.mkdir(parents=True, exist_ok=True)
        if not ws.is_dir():
            raise FileNotFoundError(f"No se pudo crear workspace: {ws}")
        n = self.config.n_simulaciones
        k_columnas = len(self.config.nombres_variables) + 9  # + derivadas
        ram_mb = n * k_columnas * 8 / 1024**2
        print(f"🛫 Pre-flight OK — workspace: {ws.resolve()}")
        print(f"   Escenarios: {n:,} · RAM estimada de resultados: "
              f"{ram_mb:,.0f} MB")
        if n < MIN_SIMULACIONES_CONFIABLE:
            print(f"⚠️  n={n:,} < {MIN_SIMULACIONES_CONFIABLE:,}: percentiles "
                  f"extremos (P1/P99) con error muestral apreciable.")

    # ------------------------------------------------------------------
    # Muestreo: cópula gaussiana + transformada inversa por marginal.
    # ------------------------------------------------------------------
    def _muestrear(self, rng: np.random.Generator) -> pd.DataFrame:
        """Genera las muestras correlacionadas de todos los insumos.

        Método: cópula gaussiana. Se generan normales multivariadas con la
        matriz de correlación objetivo (vía Cholesky), se transforman a
        uniformes con la CDF normal y cada uniforme se mapea a su marginal
        con la función cuantil. Limitación documentada: la correlación
        inducida es de rango (aprox. la declarada), no Pearson exacta
        sobre las marginales — suficiente y estándar para análisis de
        riesgo v1.

        Args:
            rng: Generador de números aleatorios ya sembrado.

        Returns:
            DataFrame (n_simulaciones x k) con una columna por insumo.
        """
        nombres = self.config.nombres_variables
        matriz = self.config.matriz_correlacion()
        cholesky = np.linalg.cholesky(matriz)
        z = rng.standard_normal((self.config.n_simulaciones, len(nombres)))
        z_correlacionada = z @ cholesky.T
        uniformes = stats.norm.cdf(z_correlacionada)
        uniformes = np.clip(uniformes, EPSILON_UNIFORME,
                            1.0 - EPSILON_UNIFORME)
        datos = {}
        for i, nombre in enumerate(nombres):
            ppf = crear_funcion_cuantil(self.config.variables[nombre])
            datos[nombre] = ppf(uniformes[:, i])
        return pd.DataFrame(datos)

    def _validar_muestras(self, muestras: pd.DataFrame) -> None:
        """Verifica rangos económicos post-muestreo (Trust but Verify).

        Args:
            muestras: Insumos simulados.

        Raises:
            ValueError: Si alguna variable produce valores fuera de su
                rango económico admisible, con sugerencia de corrección.
        """
        for nombre, (minimo, maximo, sugerencia) in RANGOS_VALIDOS.items():
            valores = muestras[nombre].to_numpy()
            fuera = int(((valores < minimo) | (valores >= maximo)).sum())
            if nombre in {"merma_pct", "arancel_pct"}:
                fuera = int(((valores < minimo) | (valores > maximo)).sum())
            if fuera > 0:
                raise ValueError(
                    f"'{nombre}': {fuera:,} de {valores.size:,} escenarios "
                    f"fuera del rango económico [{minimo}, {maximo}). La "
                    f"distribución elegida es inadecuada para esta variable "
                    f"— {sugerencia}. (Este control existe porque la "
                    f"propuesta original modelaba el arancel como Normal, "
                    f"lo cual produce aranceles negativos.)"
                )

    # ------------------------------------------------------------------
    # Checkpoint cache-aside con hash de configuración.
    # ------------------------------------------------------------------
    def _hash_config(self) -> str:
        """Hash estable de la configuración para nombrar checkpoints."""
        # default=str cubre Paths y arrays de bootstrap.
        serial = json.dumps(asdict(self.config), sort_keys=True, default=str)
        return hashlib.md5(serial.encode()).hexdigest()[:10]

    def ejecutar(self, forzar: bool = False) -> ResultadoSimulacion:
        """Corre el pipeline completo (o reutiliza checkpoint idéntico).

        Args:
            forzar: Si True, re-simula aunque exista checkpoint. Úselo
                cuando cambió la lógica del modelo, no los parámetros
                (un hash igual implica parámetros idénticos).

        Returns:
            ResultadoSimulacion con escenarios, métricas, tornado,
            riesgo condicional y metadatos auditables.
        """
        inicio = time.perf_counter()
        etiqueta = self._hash_config()
        ws = self.config.ruta_workspace
        ruta_parquet = ws / f"escenarios_{etiqueta}.parquet"
        ruta_metadata = ws / f"metadatos_{etiqueta}.json"

        if not forzar and ruta_parquet.exists():
            resultados = pd.read_parquet(ruta_parquet)
            print(f"♻️  Checkpoint reutilizado: {ruta_parquet.name} "
                  f"({len(resultados):,} escenarios). Use forzar=True para "
                  f"re-simular.")
        else:
            rng = np.random.default_rng(self.config.semilla)
            muestras = self._muestrear(rng)
            print(f"✅ {len(muestras):,} escenarios muestreados "
                  f"({len(muestras.columns)} variables, cópula gaussiana)")
            self._validar_muestras(muestras)
            print("✅ Rangos económicos de insumos verificados")
            resultados = calcular_resultados(
                muestras, self.config.ficha, self.config.cobertura
            )
            resultados.to_parquet(ruta_parquet, index=False,
                                  compression="snappy")
            tamano_mb = ruta_parquet.stat().st_size / 1024**2
            print(f"💾 {ruta_parquet.name} ({len(resultados):,} escenarios · "
                  f"{tamano_mb:.1f} MB)")

        metricas = calcular_metricas(resultados)
        tornado = calcular_tornado(resultados,
                                   self.config.nombres_variables)
        variables_top = tornado.loc[tornado["abs_rho"] > 0, "variable"]
        riesgo_cond = riesgo_condicional_por_quintil(
            resultados, variables_top.tolist()
        )
        duracion = time.perf_counter() - inicio

        metadatos = {
            "version_modelo": VERSION_MODELO,
            "hash_config": etiqueta,
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "semilla": self.config.semilla,
            "n_simulaciones": self.config.n_simulaciones,
            "incoterm": self.config.ficha.incoterm,
            "producto": self.config.ficha.producto,
            "mercado_destino": self.config.ficha.mercado_destino,
            "cobertura": (asdict(self.config.cobertura)
                          if self.config.cobertura else None),
            "variables": {
                nombre: {
                    "distribucion": v.distribucion,
                    "parametros": {kk: (vv if not hasattr(vv, "tolist")
                                        else "serie_datos")
                                   for kk, vv in v.parametros.items()},
                    "fuente": v.fuente,
                }
                for nombre, v in self.config.variables.items()
            },
            "correlaciones": self.config.correlaciones,
            "duracion_segundos": round(duracion, 3),
            "versiones": {
                "numpy": np.__version__,
                "pandas": pd.__version__,
            },
        }
        ruta_metadata.write_text(
            json.dumps(metadatos, indent=2, ensure_ascii=False, default=str),
            encoding="utf-8",
        )
        print(f"📋 Metadatos de auditoría: {ruta_metadata.name}")
        self._reportar_composicion(resultados, metricas)
        return ResultadoSimulacion(
            resultados=resultados,
            metricas=metricas,
            tornado=tornado,
            riesgo_condicional=riesgo_cond,
            metadatos=metadatos,
            duracion_segundos=duracion,
        )

    @staticmethod
    def _reportar_composicion(resultados: pd.DataFrame,
                              metricas: dict) -> None:
        """Reporte visual de composición (no solo totales)."""
        n = len(resultados)
        etiquetas = [
            ("Pérdida (utilidad < 0)", metricas["prob_perdida"]),
            ("Ganancia (utilidad >= 0)", metricas["prob_ganancia"]),
        ]
        print(f"\n{'=' * 56}\n📊 COMPOSICIÓN DE ESCENARIOS ({n:,})\n{'=' * 56}")
        for etiqueta, proporcion in etiquetas:
            barra = "█" * int(proporcion * 30)
            print(f"  {etiqueta:<28} {proporcion:>7.2%}  {barra}")
        print("=" * 56)
