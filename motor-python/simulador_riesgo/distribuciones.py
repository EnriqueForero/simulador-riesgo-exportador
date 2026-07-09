"""Simulador de Riesgo y Margen Exportador — Fábrica de distribuciones.

Context: Google Colab Free (~12 GB RAM). Todo vectorizado con scipy.stats:
cero bucles por iteración de simulación.
Dependencies: numpy, scipy.

Cada VariableAleatoria se traduce a su función cuantil (ppf) vectorizada.
El motor genera uniformes correlacionadas vía cópula gaussiana y las
transforma con estas ppf (método de la transformada inversa). Esto permite
combinar marginales arbitrarias (lognormal, PERT, discreta, bootstrap) con
una estructura de dependencia declarada — corrección directa al supuesto
"todo es Normal" de la propuesta original.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

from typing import Callable

import numpy as np
from scipy import stats

from .config import VariableAleatoria

# Tipo de la función cuantil: uniformes (0,1) -> valores de la variable.
FuncionCuantil = Callable[[np.ndarray], np.ndarray]


def _params_lognormal(media: float, desviacion: float) -> tuple[float, float]:
    """Convierte media y desviación ARITMÉTICAS a parámetros log-espacio.

    El usuario piensa en "precio medio 2.500 USD con desviación 300"; la
    lognormal de scipy se parametriza en el espacio logarítmico. Hacer la
    conversión aquí evita que cada usuario la haga mal por su cuenta.

    Args:
        media: Media aritmética deseada (> 0).
        desviacion: Desviación estándar aritmética deseada (> 0).

    Returns:
        Tupla (mu_log, sigma_log) para scipy.stats.lognorm.
    """
    sigma2 = np.log(1.0 + (desviacion / media) ** 2)
    mu = np.log(media) - sigma2 / 2.0
    return mu, float(np.sqrt(sigma2))


def _ppf_discreta(valores: np.ndarray, probs: np.ndarray) -> FuncionCuantil:
    """Construye la función cuantil de una distribución discreta.

    Args:
        valores: Valores posibles (p. ej., escenarios de arancel).
        probs: Probabilidades asociadas (suman 1, ya validado en config).

    Returns:
        Función que mapea uniformes (0,1) a valores discretos.
    """
    acumulada = np.cumsum(probs)

    def ppf(u: np.ndarray) -> np.ndarray:
        indices = np.searchsorted(acumulada, u, side="right")
        return valores[np.clip(indices, 0, valores.size - 1)]

    return ppf


def crear_funcion_cuantil(variable: VariableAleatoria) -> FuncionCuantil:
    """Crea la función cuantil (ppf) vectorizada de una variable.

    Args:
        variable: Especificación validada (ver config.VariableAleatoria).

    Returns:
        Función vectorizada u -> x que transforma uniformes en (0,1) a
        realizaciones de la variable según su distribución marginal.

    Raises:
        ValueError: Si la distribución no está implementada (defensa en
            profundidad; config ya valida el nombre).
    """
    p = variable.parametros
    d = variable.distribucion

    if d == "constante":
        valor = float(p["valor"])
        return lambda u: np.full(u.shape, valor)

    if d == "normal":
        dist = stats.norm(loc=p["media"], scale=p["desviacion"])
        return dist.ppf

    if d == "normal_truncada":
        a = (p["minimo"] - p["media"]) / p["desviacion"]
        b = (p["maximo"] - p["media"]) / p["desviacion"]
        dist = stats.truncnorm(a, b, loc=p["media"], scale=p["desviacion"])
        return dist.ppf

    if d == "lognormal":
        mu, sigma = _params_lognormal(p["media"], p["desviacion"])
        dist = stats.lognorm(s=sigma, scale=np.exp(mu))
        return dist.ppf

    if d == "triangular":
        escala = p["maximo"] - p["minimo"]
        c = (p["moda"] - p["minimo"]) / escala
        dist = stats.triang(c=c, loc=p["minimo"], scale=escala)
        return dist.ppf

    if d == "pert":
        # PERT clásica: Beta reescalada con concentración lambda = 4.
        escala = p["maximo"] - p["minimo"]
        alfa = 1.0 + 4.0 * (p["moda"] - p["minimo"]) / escala
        beta = 1.0 + 4.0 * (p["maximo"] - p["moda"]) / escala
        dist = stats.beta(alfa, beta, loc=p["minimo"], scale=escala)
        return dist.ppf

    if d == "beta":
        escala = p["maximo"] - p["minimo"]
        dist = stats.beta(p["alfa"], p["beta"], loc=p["minimo"], scale=escala)
        return dist.ppf

    if d == "uniforme":
        dist = stats.uniform(loc=p["minimo"], scale=p["maximo"] - p["minimo"])
        return dist.ppf

    if d == "discreta":
        valores = np.asarray(p["valores"], dtype=float)
        probs = np.asarray(p["probabilidades"], dtype=float)
        return _ppf_discreta(valores, probs)

    if d == "bootstrap":
        datos = np.sort(np.asarray(p["datos"], dtype=float))
        # Cuantil empírico: la ppf de la distribución empírica de los datos.
        return lambda u: np.quantile(datos, u, method="linear")

    raise ValueError(f"Distribución '{d}' sin implementación en el motor.")
