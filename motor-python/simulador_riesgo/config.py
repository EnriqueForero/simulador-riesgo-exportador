"""Simulador de Riesgo y Margen Exportador — Configuración central.

Context: Google Colab Free (~12 GB RAM, sesión ~12 h). Sin dependencias
externas más allá de numpy/scipy/pandas/matplotlib (preinstaladas en Colab).
Data source: insumos declarados por el usuario (ficha de operación) +
distribuciones documentadas con fuente por variable (trazabilidad).
Dependencies: numpy.

Diseño: toda la parametrización vive aquí en dataclasses congeladas con
validación en __post_init__ (Fail Fast). Cero números mágicos en la lógica
de negocio. Este módulo corrige errores metodológicos de la propuesta
original: el arancel se modela como escenario discreto (no Normal), y las
variables con soporte positivo o colas pesadas usan lognormal/PERT.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

import numpy as np

VERSION_MODELO = "1.0.0"

# Distribuciones soportadas por el motor (ver distribuciones.py).
DISTRIBUCIONES_VALIDAS: frozenset[str] = frozenset({
    "normal",
    "normal_truncada",
    "lognormal",
    "triangular",
    "pert",
    "beta",
    "uniforme",
    "discreta",
    "bootstrap",
    "constante",
})

# Variables canónicas que el modelo financiero (modelo.py) espera recibir.
# Cualquier nombre fuera de este conjunto es un error de configuración.
VARIABLES_REQUERIDAS: frozenset[str] = frozenset({
    "precio_usd_ton",   # precio de venta por tonelada, en USD
    "trm",              # tasa de cambio COP/USD al momento de monetizar
    "flete_usd",        # flete internacional total del envío, en USD
    "seguro_usd",       # seguro internacional total del envío, en USD
    "merma_pct",        # fracción de producto perdido en tránsito [0, 1)
    "arancel_pct",      # arancel ad valorem del país destino [0, 1)
})

# Simplificación documentada de Incoterms® 2020: qué costos asume el
# exportador según el término pactado. v1 cubre los cuatro términos más
# comunes en carga marítima colombiana. NO sustituye asesoría aduanera.
REGLAS_INCOTERM: dict[str, dict[str, bool]] = {
    "FOB": {"paga_flete": False, "paga_seguro": False, "paga_arancel": False},
    "CFR": {"paga_flete": True, "paga_seguro": False, "paga_arancel": False},
    "CIF": {"paga_flete": True, "paga_seguro": True, "paga_arancel": False},
    "DDP": {"paga_flete": True, "paga_seguro": True, "paga_arancel": True},
}

# Umbrales operativos (no mágicos: centralizados y documentados).
MIN_SIMULACIONES_CONFIABLE = 10_000   # debajo de esto, percentiles inestables
MIN_DATOS_BOOTSTRAP = 30              # muestras mínimas para bootstrap serio
TOLERANCIA_SUMA_PROBS = 1e-6          # tolerancia numérica para prob. discretas
DIAS_ANIO = 365
EPSILON_UNIFORME = 1e-10              # recorte de u para estabilidad de ppf


def _validar_positivo(nombre: str, valor: float, estricto: bool = True) -> None:
    """Valida que un parámetro numérico sea positivo (o no negativo).

    Args:
        nombre: Nombre del parámetro, para el mensaje de error.
        valor: Valor a validar.
        estricto: Si True exige > 0; si False exige >= 0.

    Raises:
        ValueError: Si el valor no cumple la condición.
    """
    if estricto and not valor > 0:
        raise ValueError(f"'{nombre}' debe ser > 0; recibido {valor!r}.")
    if not estricto and valor < 0:
        raise ValueError(f"'{nombre}' debe ser >= 0; recibido {valor!r}.")


@dataclass(frozen=True)
class VariableAleatoria:
    """Especificación de una variable de entrada del modelo.

    Cada variable declara su distribución, sus parámetros y —clave para la
    gobernanza del modelo— la *fuente* del supuesto. Un resultado sin
    trazabilidad de insumos no es defendible ante un comité técnico.

    Args:
        nombre: Nombre canónico (debe pertenecer a VARIABLES_REQUERIDAS).
        distribucion: Una de DISTRIBUCIONES_VALIDAS.
        parametros: Dict de parámetros según la distribución:
            normal: {media, desviacion}
            normal_truncada: {media, desviacion, minimo, maximo}
            lognormal: {media, desviacion} (media y desv. ARITMÉTICAS)
            triangular / pert: {minimo, moda, maximo}
            beta: {alfa, beta, minimo, maximo}
            uniforme: {minimo, maximo}
            discreta: {valores: list, probabilidades: list}
            bootstrap: {datos: array-like de observaciones históricas}
            constante: {valor}
        fuente: Origen del supuesto (URL, serie histórica, juicio experto).
        unidad: Unidad de medida, para reportes.
        descripcion: Texto libre para el reporte metodológico.

    Raises:
        ValueError: Si la distribución no existe o los parámetros son
            inconsistentes (Fail Fast: se valida antes de simular).
    """

    nombre: str
    distribucion: str
    parametros: dict
    fuente: str = "SIN DOCUMENTAR — completar antes de uso institucional"
    unidad: str = ""
    descripcion: str = ""

    def __post_init__(self) -> None:
        if self.distribucion not in DISTRIBUCIONES_VALIDAS:
            raise ValueError(
                f"Variable '{self.nombre}': distribución "
                f"'{self.distribucion}' no soportada. "
                f"Válidas: {sorted(DISTRIBUCIONES_VALIDAS)}."
            )
        p = self.parametros
        d = self.distribucion
        if d in {"normal", "lognormal", "normal_truncada"}:
            _validar_positivo(f"{self.nombre}.desviacion", p["desviacion"])
            if d == "lognormal":
                _validar_positivo(f"{self.nombre}.media", p["media"])
        if d == "normal_truncada" and not p["minimo"] < p["maximo"]:
            raise ValueError(f"'{self.nombre}': minimo debe ser < maximo.")
        if d in {"triangular", "pert"}:
            if not p["minimo"] <= p["moda"] <= p["maximo"]:
                raise ValueError(
                    f"'{self.nombre}': se requiere minimo <= moda <= maximo; "
                    f"recibido {p}."
                )
            if not p["minimo"] < p["maximo"]:
                raise ValueError(f"'{self.nombre}': minimo debe ser < maximo.")
        if d == "beta":
            _validar_positivo(f"{self.nombre}.alfa", p["alfa"])
            _validar_positivo(f"{self.nombre}.beta", p["beta"])
            if not p["minimo"] < p["maximo"]:
                raise ValueError(f"'{self.nombre}': minimo debe ser < maximo.")
        if d == "uniforme" and not p["minimo"] < p["maximo"]:
            raise ValueError(f"'{self.nombre}': minimo debe ser < maximo.")
        if d == "discreta":
            valores = np.asarray(p["valores"], dtype=float)
            probs = np.asarray(p["probabilidades"], dtype=float)
            if valores.size != probs.size or valores.size == 0:
                raise ValueError(
                    f"'{self.nombre}': valores y probabilidades deben tener "
                    f"la misma longitud no nula."
                )
            if (probs < 0).any():
                raise ValueError(f"'{self.nombre}': probabilidades negativas.")
            if abs(probs.sum() - 1.0) > TOLERANCIA_SUMA_PROBS:
                raise ValueError(
                    f"'{self.nombre}': las probabilidades suman "
                    f"{probs.sum():.6f}, deben sumar 1."
                )
        if d == "bootstrap":
            datos = np.asarray(p["datos"], dtype=float)
            if datos.size < MIN_DATOS_BOOTSTRAP:
                raise ValueError(
                    f"'{self.nombre}': bootstrap requiere >= "
                    f"{MIN_DATOS_BOOTSTRAP} observaciones; hay {datos.size}. "
                    f"Con menos datos, use una distribución paramétrica."
                )
            if np.isnan(datos).any():
                raise ValueError(f"'{self.nombre}': datos bootstrap con NaN.")


@dataclass(frozen=True)
class FichaOperacion:
    """Ficha determinística de la operación de exportación.

    Contiene los parámetros que el exportador conoce o pacta y que NO se
    modelan como aleatorios en v1 (volumen, costos internos, comisión,
    condiciones de pago). La separación explícita entre lo determinístico,
    lo aleatorio y lo discrecional es un requisito metodológico del
    documento de observaciones.

    Args:
        producto: Descripción del producto exportado.
        mercado_destino: País o mercado de destino.
        incoterm: Uno de REGLAS_INCOTERM (FOB, CFR, CIF, DDP).
        volumen_ton: Toneladas del envío (> 0).
        costo_produccion_cop_ton: Costo de producción por tonelada, COP.
        costos_fijos_cop: Costos internos fijos del envío (transporte
            interno, agenciamiento, portuarios de origen), COP.
        comision_pct: Comisión comercial sobre ingresos, fracción [0, 1).
        plazo_pago_dias: Días entre embarque y pago del comprador (>= 0).
        tasa_financiera_ea: Costo de capital de trabajo, efectivo anual
            (>= 0). Se aplica sobre los costos COP durante el plazo de pago.

    Raises:
        ValueError: Ante Incoterm desconocido o magnitudes inválidas.
    """

    producto: str
    mercado_destino: str
    incoterm: str
    volumen_ton: float
    costo_produccion_cop_ton: float
    costos_fijos_cop: float
    comision_pct: float = 0.0
    plazo_pago_dias: int = 0
    tasa_financiera_ea: float = 0.0

    def __post_init__(self) -> None:
        if self.incoterm not in REGLAS_INCOTERM:
            raise ValueError(
                f"Incoterm '{self.incoterm}' no soportado en v1. "
                f"Válidos: {sorted(REGLAS_INCOTERM)}."
            )
        _validar_positivo("volumen_ton", self.volumen_ton)
        _validar_positivo(
            "costo_produccion_cop_ton", self.costo_produccion_cop_ton,
            estricto=False,
        )
        _validar_positivo("costos_fijos_cop", self.costos_fijos_cop,
                          estricto=False)
        if not 0 <= self.comision_pct < 1:
            raise ValueError("comision_pct debe estar en [0, 1).")
        if self.plazo_pago_dias < 0:
            raise ValueError("plazo_pago_dias debe ser >= 0.")
        _validar_positivo("tasa_financiera_ea", self.tasa_financiera_ea,
                          estricto=False)


@dataclass(frozen=True)
class CoberturaForward:
    """Cobertura cambiaria forward sobre la exposición neta en USD.

    Modela el instrumento que el Banco de la República describe como
    mecanismo de protección ante variaciones de la tasa de cambio: una
    fracción de la exposición se monetiza a la tasa pactada y el resto a la
    TRM simulada. Permite responder "¿vale la pena cubrirse?" comparando la
    distribución de utilidad con y sin cobertura.

    Args:
        pct_cubierto: Fracción de la exposición neta USD cubierta [0, 1].
        tasa_forward: Tasa COP/USD pactada en el forward (> 0). El costo
            del instrumento va implícito en la diferencia frente al spot.
    """

    pct_cubierto: float
    tasa_forward: float

    def __post_init__(self) -> None:
        if not 0 <= self.pct_cubierto <= 1:
            raise ValueError("pct_cubierto debe estar en [0, 1].")
        _validar_positivo("tasa_forward", self.tasa_forward)


@dataclass(frozen=True)
class ConfigSimulacion:
    """Configuración completa de una corrida de simulación.

    Une la ficha determinística, las variables aleatorias, las
    correlaciones entre insumos y los parámetros de ejecución. Valida la
    coherencia global (variables requeridas presentes, matriz de
    correlación definida-positiva) ANTES de gastar cómputo.

    Args:
        ficha: Ficha determinística de la operación.
        variables: Dict {nombre_canónico: VariableAleatoria}. Deben estar
            exactamente las de VARIABLES_REQUERIDAS (una constante también
            es una VariableAleatoria con distribución 'constante').
        correlaciones: Lista de tuplas (var_a, var_b, rho) con la
            correlación de rango objetivo entre pares de insumos. Se
            induce vía cópula gaussiana. Vacía = independencia.
        cobertura: Cobertura forward opcional (None = sin cobertura).
        n_simulaciones: Número de escenarios (>= 1_000).
        semilla: Semilla del generador (reproducibilidad total).
        workspace: Directorio de trabajo para checkpoints y metadatos.
        umbral_alerta_perdida: P(pérdida) a partir de la cual el reporte
            ejecutivo emite alerta de riesgo material.

    Raises:
        ValueError: Ante configuración incompleta o inconsistente.
    """

    ficha: FichaOperacion
    variables: dict[str, VariableAleatoria]
    correlaciones: list[tuple[str, str, float]] = field(default_factory=list)
    cobertura: Optional[CoberturaForward] = None
    n_simulaciones: int = 100_000
    semilla: int = 42
    workspace: str = "./salidas_simulador"
    umbral_alerta_perdida: float = 0.10

    def __post_init__(self) -> None:
        declaradas = set(self.variables)
        faltantes = VARIABLES_REQUERIDAS - declaradas
        desconocidas = declaradas - VARIABLES_REQUERIDAS
        if faltantes:
            raise ValueError(
                f"Faltan variables requeridas: {sorted(faltantes)}. "
                f"Si una es fija, declárela con distribución 'constante'."
            )
        if desconocidas:
            raise ValueError(
                f"Variables desconocidas para el modelo v1: "
                f"{sorted(desconocidas)}. Válidas: "
                f"{sorted(VARIABLES_REQUERIDAS)}."
            )
        for nombre, var in self.variables.items():
            if nombre != var.nombre:
                raise ValueError(
                    f"Clave '{nombre}' no coincide con VariableAleatoria."
                    f"nombre='{var.nombre}'."
                )
        if self.n_simulaciones < 1_000:
            raise ValueError(
                "n_simulaciones debe ser >= 1.000; con menos, los "
                "percentiles extremos no son confiables."
            )
        if not 0 < self.umbral_alerta_perdida < 1:
            raise ValueError("umbral_alerta_perdida debe estar en (0, 1).")
        for var_a, var_b, rho in self.correlaciones:
            for v in (var_a, var_b):
                if v not in self.variables:
                    raise ValueError(
                        f"Correlación referencia variable inexistente '{v}'."
                    )
            if var_a == var_b:
                raise ValueError("No se permite correlación de una variable "
                                 "consigo misma.")
            if not -1 < rho < 1:
                raise ValueError(
                    f"rho({var_a},{var_b})={rho} fuera de (-1, 1)."
                )
        # Verifica que la matriz sea definida-positiva (Cholesky) YA,
        # no después de generar millones de números.
        self.matriz_correlacion()

    @property
    def nombres_variables(self) -> list[str]:
        """Orden canónico y estable de las variables para el muestreo."""
        return sorted(self.variables)

    def matriz_correlacion(self) -> np.ndarray:
        """Construye la matriz de correlación objetivo entre insumos.

        Returns:
            Matriz simétrica k x k (identidad si no hay correlaciones).

        Raises:
            ValueError: Si la matriz resultante no es definida-positiva
                (correlaciones mutuamente incompatibles).
        """
        nombres = self.nombres_variables
        indice = {nombre: i for i, nombre in enumerate(nombres)}
        matriz = np.eye(len(nombres))
        for var_a, var_b, rho in self.correlaciones:
            i, j = indice[var_a], indice[var_b]
            matriz[i, j] = rho
            matriz[j, i] = rho
        try:
            np.linalg.cholesky(matriz)
        except np.linalg.LinAlgError as exc:
            raise ValueError(
                "La matriz de correlaciones no es definida-positiva: las "
                "correlaciones declaradas son mutuamente incompatibles. "
                "Reduzca las magnitudes de rho o elimine pares."
            ) from exc
        return matriz

    @property
    def ruta_workspace(self) -> Path:
        """Workspace como pathlib.Path (regla: nunca concatenar strings)."""
        return Path(self.workspace)
