"""Simulador de Riesgo y Margen Exportador — Reportes y gráficos.

Context: Google Colab Free. matplotlib puro (preinstalado); sin seaborn.
Dependencies: numpy, pandas, matplotlib.

Entregables visuales y ejecutivos. El reporte ejecutivo aplica reglas de
recomendación TRANSPARENTES (umbral configurable, lógica visible) y cierra
siempre con los límites del modelo: esta herramienta estima distribuciones
bajo supuestos declarados; no garantiza resultados ni constituye asesoría
financiera, cambiaria, aduanera o legal.

Author: GIC — ProColombia  Date: 2026-07-03  Version: 1.0.0
"""

from __future__ import annotations

import numpy as np
from matplotlib import pyplot as plt
from matplotlib.figure import Figure

from .config import ConfigSimulacion
from .motor import ResultadoSimulacion

BINS_HISTOGRAMA = 60
COLOR_PERDIDA = "#c0392b"
COLOR_GANANCIA = "#1e8449"
COLOR_NEUTRO = "#2c3e50"
MAX_VARIABLES_TORNADO = 8
TOP_VARIABLES_CONDICIONAL = 3


def figura_distribucion(resultado: ResultadoSimulacion) -> Figure:
    """Histograma de utilidad + curva de probabilidad de excedencia.

    Args:
        resultado: Salida del motor.

    Returns:
        Figura matplotlib con dos paneles: distribución de utilidad (con
        P5/P50/P95 y la línea de pérdida) y P(utilidad > x).
    """
    utilidad = resultado.resultados["utilidad_cop"].to_numpy()
    m = resultado.metricas
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 4.5))

    ax1.hist(utilidad[utilidad < 0], bins=BINS_HISTOGRAMA // 3,
             color=COLOR_PERDIDA, alpha=0.85, label="Pérdida")
    ax1.hist(utilidad[utilidad >= 0], bins=BINS_HISTOGRAMA,
             color=COLOR_GANANCIA, alpha=0.75, label="Ganancia")
    for clave, estilo in (("p5", ":"), ("p50", "--"), ("p95", ":")):
        ax1.axvline(m["percentiles"][clave], color=COLOR_NEUTRO,
                    linestyle=estilo, linewidth=1.2)
        ax1.text(m["percentiles"][clave], ax1.get_ylim()[1] * 0.95,
                 clave.upper(), rotation=90, va="top", fontsize=8,
                 color=COLOR_NEUTRO)
    ax1.axvline(0, color="black", linewidth=1.5)
    ax1.set_title(
        f"Distribución de utilidad — P(pérdida) = {m['prob_perdida']:.1%}"
    )
    ax1.set_xlabel("Utilidad del envío (COP)")
    ax1.set_ylabel("Escenarios")
    ax1.legend(loc="upper left", fontsize=8)

    ordenada = np.sort(utilidad)
    excedencia = 1.0 - np.arange(1, ordenada.size + 1) / ordenada.size
    ax2.plot(ordenada, excedencia, color=COLOR_NEUTRO, linewidth=1.6)
    ax2.axvline(0, color=COLOR_PERDIDA, linewidth=1.2, linestyle="--",
                label=f"P(pérdida) = {m['prob_perdida']:.1%}")
    ax2.set_title("Probabilidad de excedencia P(utilidad > x)")
    ax2.set_xlabel("Utilidad del envío (COP)")
    ax2.set_ylabel("Probabilidad")
    ax2.set_ylim(0, 1)
    ax2.legend(fontsize=8)
    fig.tight_layout()
    return fig


def figura_tornado(resultado: ResultadoSimulacion) -> Figure:
    """Gráfico tornado de sensibilidad (Spearman insumo vs. utilidad).

    Args:
        resultado: Salida del motor.

    Returns:
        Figura de barras horizontales ordenadas por |rho|.
    """
    tornado = resultado.tornado.head(MAX_VARIABLES_TORNADO).iloc[::-1]
    colores = [COLOR_GANANCIA if r >= 0 else COLOR_PERDIDA
               for r in tornado["rho_spearman"]]
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.barh(tornado["variable"], tornado["rho_spearman"], color=colores,
            alpha=0.85)
    ax.axvline(0, color="black", linewidth=1)
    ax.set_title("Tornado de sensibilidad — ¿qué variable mueve la utilidad?")
    ax.set_xlabel("Correlación de Spearman con la utilidad")
    ax.set_xlim(-1, 1)
    fig.tight_layout()
    return fig


def figura_riesgo_condicional(resultado: ResultadoSimulacion) -> Figure:
    """P(pérdida) por quintil de las variables más influyentes.

    Args:
        resultado: Salida del motor.

    Returns:
        Figura de líneas: una serie por variable del top del tornado.
    """
    top = (
        resultado.tornado.loc[resultado.tornado["abs_rho"] > 0, "variable"]
        .head(TOP_VARIABLES_CONDICIONAL)
        .tolist()
    )
    datos = resultado.riesgo_condicional
    fig, ax = plt.subplots(figsize=(8, 4))
    for variable in top:
        bloque = datos[datos["variable"] == variable]
        ax.plot(bloque["quintil"], bloque["prob_perdida"], marker="o",
                label=variable)
    ax.axhline(resultado.metricas["prob_perdida"], color=COLOR_NEUTRO,
               linestyle="--", linewidth=1,
               label=f"P(pérdida) global "
                     f"{resultado.metricas['prob_perdida']:.1%}")
    ax.set_title("¿Dónde se concentra el riesgo? P(pérdida) por quintil")
    ax.set_xlabel("Quintil del insumo (1 = valores bajos, 5 = altos)")
    ax.set_ylabel("P(pérdida) condicional")
    ax.set_xticks(range(1, 6))
    ax.legend(fontsize=8)
    fig.tight_layout()
    return fig


def _formato_cop(valor: float) -> str:
    """Formatea COP con separador de miles (convención es-CO simple)."""
    return f"${valor:,.0f} COP"


def generar_reporte_ejecutivo(
    resultado: ResultadoSimulacion,
    config: ConfigSimulacion,
) -> str:
    """Redacta el reporte ejecutivo con recomendaciones basadas en reglas.

    Las reglas son deliberadamente transparentes (nada de caja negra):
    - Alerta si P(pérdida) supera config.umbral_alerta_perdida.
    - La palanca prioritaria es la variable #1 del tornado.
    - La TRM crítica se contrasta contra la TRM simulada.

    Args:
        resultado: Salida del motor.
        config: Configuración de la corrida (para umbrales y ficha).

    Returns:
        Texto plano listo para imprimir o enviar por la futura API.
    """
    m = resultado.metricas
    p = m["percentiles"]
    ficha = config.ficha
    top = resultado.tornado.iloc[0]
    lineas = [
        "=" * 64,
        "REPORTE EJECUTIVO — SIMULADOR DE RIESGO Y MARGEN EXPORTADOR",
        f"Operación: {ficha.producto} → {ficha.mercado_destino} "
        f"({ficha.incoterm}, {ficha.volumen_ton:g} ton)",
        f"Escenarios: {m['n_escenarios']:,} · semilla {config.semilla} · "
        f"modelo v{resultado.metadatos.get('version_modelo', '?')}",
        "=" * 64,
        "",
        "RESULTADO CENTRAL",
        f"  Utilidad mediana (P50):        {_formato_cop(m['mediana'])}",
        f"  Rango P10-P90:                 {_formato_cop(p['p10'])}  a  "
        f"{_formato_cop(p['p90'])}",
        f"  Probabilidad de pérdida:       {m['prob_perdida']:.1%}",
        f"  Margen mediano sobre ingresos: {m['margen_mediano_pct']:.1%}",
        "",
        "RIESGO DE COLA (severidad, no solo frecuencia)",
        f"  VaR 95 %  (pérdida que solo se excede el 5 % de las veces): "
        f"{_formato_cop(m['var_95'])}",
        f"  CVaR 95 % (pérdida esperada en ese 5 % peor):               "
        f"{_formato_cop(m['cvar_95'])}",
        "",
        "PALANCAS",
        f"  Variable dominante del resultado: {top['variable']} "
        f"(rho Spearman = {top['rho_spearman']:+.2f})",
    ]
    if np.isfinite(m["trm_critica_p50"]):
        lineas += [
            f"  TRM crítica (equilibrio) P50:  "
            f"{m['trm_critica_p50']:,.0f} COP/USD",
            f"  TRM crítica P90 (colchón):     "
            f"{m['trm_critica_p90']:,.0f} COP/USD",
        ]
    lineas.append("")
    lineas.append("LECTURA DE RIESGO")
    if m["prob_perdida"] > config.umbral_alerta_perdida:
        lineas.append(
            f"  ⚠️  P(pérdida) = {m['prob_perdida']:.1%} supera el umbral "
            f"de alerta ({config.umbral_alerta_perdida:.0%}). Riesgo "
            f"material: evalúe fijar '{top['variable']}' (contrato, tarifa "
            f"o cobertura) y re-simule antes de comprometer la operación."
        )
    else:
        lineas.append(
            f"  ✅ P(pérdida) = {m['prob_perdida']:.1%}, por debajo del "
            f"umbral de alerta ({config.umbral_alerta_perdida:.0%}). El "
            f"riesgo residual se concentra en la cola: revise CVaR y el "
            f"gráfico de riesgo condicional antes de decidir."
        )
    if config.cobertura is None:
        lineas.append(
            "  Sin cobertura cambiaria declarada: puede re-simular con "
            "CoberturaForward para cuantificar cuánta P(pérdida) elimina "
            "y a qué costo."
        )
    lineas += [
        "",
        "LÍMITES DEL MODELO (leer antes de decidir)",
        "  Los resultados dependen íntegramente de las distribuciones y",
        "  fuentes declaradas en la configuración (si los insumos son",
        "  débiles, la salida es basura con formato probabilístico).",
        "  Esta herramienta estima distribuciones bajo supuestos",
        "  declarados; NO predice el futuro, NO garantiza rentabilidad y",
        "  NO sustituye asesoría financiera, cambiaria, aduanera o legal.",
        "=" * 64,
    ]
    return "\n".join(lineas)
