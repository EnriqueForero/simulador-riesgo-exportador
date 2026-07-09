"""Genera el notebook Colab embebiendo los módulos VERIFICADOS del paquete.

Estrategia de paridad: cada módulo se embebe con %%writefile, de modo que
el notebook escribe en el disco de Colab exactamente el mismo código que
pasó los tests y ruff en este entorno. Cero divergencia notebook/paquete.
"""

from __future__ import annotations

from pathlib import Path

import nbformat as nbf

RAIZ = Path(__file__).parent
PAQUETE = RAIZ / "simulador_riesgo"
SALIDA = RAIZ / "Simulador_Riesgo_Exportador.ipynb"

MODULOS = [
    "config.py",
    "distribuciones.py",
    "modelo.py",
    "metricas.py",
    "motor.py",
    "reportes.py",
    "validacion.py",
    "__init__.py",
]

nb = nbf.v4.new_notebook()
celdas = []

# ---------------------------------------------------------------- markdown
celdas.append(nbf.v4.new_markdown_cell("""\
# Simulador de Riesgo y Margen Exportador — v1.0.0

**Motor Monte Carlo para estimar la distribución de utilidad de una operación de exportación bajo incertidumbre.**

| Entregable | Dónde |
|---|---|
| Probabilidad de pérdida, P10 / P50 / P90 | Reporte ejecutivo |
| VaR 95 % y CVaR 95 % (severidad de cola) | Reporte ejecutivo |
| TRM crítica de equilibrio (P50 y P90) | Reporte ejecutivo |
| Tornado de sensibilidad (¿qué variable manda?) | Gráfico 2 |
| P(pérdida) condicional por quintil de cada insumo | Gráfico 3 |
| Metadatos de auditoría (semilla, fuentes, versión) | JSON en el workspace |

**Qué NO es esta herramienta:** no predice el futuro, no calcula una "probabilidad de éxito exportador", no garantiza rentabilidad y no sustituye asesoría financiera, cambiaria, aduanera ni legal. Estima **distribuciones bajo supuestos declarados**: si los insumos son débiles, la salida es basura con formato probabilístico (GIGO).
"""))

celdas.append(nbf.v4.new_markdown_cell("""\
## Ficha metodológica (gobernanza del modelo)

**Versión del modelo:** 1.0.0 · **Semilla por defecto:** 42 (reproducibilidad exacta) · **Método:** Monte Carlo con cópula gaussiana para correlaciones entre insumos y transformada inversa por marginal.

**Correcciones aplicadas frente a la propuesta original:**

| Error de la propuesta original | Corrección en este modelo |
|---|---|
| Arancel ~ Normal(5 %, 2 %) → produce aranceles negativos | Escenarios **discretos** de política (0 %, 5 %, 10 % con probabilidades); el motor **rechaza** distribuciones que generen valores fuera de rango económico |
| "Todo con campana de Gauss" | Lognormal (precio, TRM), PERT con cola derecha (flete), Beta acotada (merma) |
| Variables independientes | Correlaciones declaradas e inducidas vía cópula gaussiana (matriz validada definida-positiva) |
| Probabilidades incoherentes entre sí (0,5 % vs 12 % vs "72 %") | Todas las métricas salen de **una sola** distribución simulada; verificación interna P(pérdida)+P(ganancia)=1 |
| "1 millón de escenarios en menos de un minuto" (sin evidencia) | Celda de **benchmark** que lo mide en su propia sesión |
| Sin Incoterms ni costo financiero | Reglas FOB/CFR/CIF/DDP + costo de capital de trabajo por plazo de pago |
| Sin trazabilidad de insumos | Campo obligatorio `fuente` por variable + metadatos JSON de cada corrida |

**Fuentes recomendadas para calibrar (reemplazan los valores ilustrativos):**
- TRM oficial e histórica: Banco de la República — https://www.banrep.gov.co/es/estadisticas/trm
- Arancel por subpartida y perfil de mercancía: DIAN — https://www.dian.gov.co/ (consulta arancelaria Muisca)
- Estadísticas de exportación / precios implícitos: DANE — https://www.dane.gov.co/index.php/estadisticas-por-tema/comercio-internacional/exportaciones
- Costos internos, merma, comisiones: registros propios del exportador (mínimo 30 observaciones para usar `bootstrap`).

**Límites declarados de la v1:** base gravable del arancel aproximada por el valor de la mercancía; Incoterms simplificados a 4 términos marítimos; correlación inducida es de rango (aprox.); el costo financiero se aplica sobre costos COP para evitar circularidad con la TRM. El **backtesting contra operaciones históricas reales es requisito previo (Fase 1)** antes de abrir la herramienta a empresarios.
"""))

celdas.append(nbf.v4.new_markdown_cell("""\
## Cómo usar este notebook

1. **Ejecutar todo:** `Entorno de ejecución → Ejecutar todas` (Colab) . La primera sección escribe el paquete `simulador_riesgo/` en el disco de la sesión — es el **mismo código** que pasó la suite de tests y el linter.
2. **Editar SOLO la celda CONFIGURACIÓN** (marcada). Cambie ficha, distribuciones, fuentes, correlaciones y cobertura.
3. Re-ejecutar desde CONFIGURACIÓN hacia abajo. El `smoke test` valida el pipeline en ~1 s antes de la corrida completa; el checkpoint parquet evita recalcular configuraciones idénticas (`FORZAR_RECALCULO = True` para forzar).

Arquitectura: **EXTRAS** (código, correr una vez) → **CONFIGURACIÓN** (lo único editable) → **EJECUTAR** (≤ 15 líneas) → gráficos y exportación.
"""))

# ---------------------------------------------------------------- extras
celdas.append(nbf.v4.new_code_cell(
    "# ══ EXTRAS 0/9 — Preparar directorio del paquete (correr una vez) ══\n"
    "from pathlib import Path\n"
    "Path('simulador_riesgo').mkdir(exist_ok=True)\n"
    "print('📁 simulador_riesgo/ listo')"
))

for i, nombre in enumerate(MODULOS, start=1):
    fuente = (PAQUETE / nombre).read_text(encoding="utf-8")
    celdas.append(nbf.v4.new_code_cell(
        f"%%writefile simulador_riesgo/{nombre}\n{fuente}"
    ))

celdas.append(nbf.v4.new_code_cell("""\
# ══ EXTRAS 9/9 — Importar el paquete recién escrito ══
import json
import pandas as pd
from matplotlib import pyplot as plt

from simulador_riesgo import (
    CoberturaForward, ConfigSimulacion, FichaOperacion, VariableAleatoria,
    SimuladorRiesgoExportador, ejecutar_smoke_test,
    figura_distribucion, figura_riesgo_condicional, figura_tornado,
    generar_reporte_ejecutivo,
)
import simulador_riesgo
print(f"✅ simulador_riesgo v{simulador_riesgo.__version__} importado")"""))

# ---------------------------------------------------------------- config
celdas.append(nbf.v4.new_markdown_cell("""\
## ✏️ CONFIGURACIÓN — la única celda que usted edita

Valores actuales: caso ilustrativo **20 ton de aguacate hass → EE. UU., DDP** (la versión corregida del caso de la propuesta original). Cada variable exige `fuente`: un supuesto sin fuente no se defiende ante un comité técnico.

Distribuciones disponibles: `normal`, `normal_truncada`, `lognormal`, `triangular`, `pert`, `beta`, `uniforme`, `discreta`, `bootstrap`, `constante`.
"""))

celdas.append(nbf.v4.new_code_cell("""\
# ╔════════════════════════════════════════════════════════════════╗
# ║ CONFIGURACIÓN — edite aquí y re-ejecute de esta celda en adelante ║
# ╚════════════════════════════════════════════════════════════════╝

N_SIMULACIONES = 100_000       # ≥ 10.000 para percentiles extremos estables
SEMILLA = 42                   # misma semilla ⇒ resultados idénticos
WORKSPACE = "./salidas_simulador"
FORZAR_RECALCULO = False       # True si cambió la LÓGICA (no los datos)

FICHA = FichaOperacion(
    producto="Aguacate hass",
    mercado_destino="Estados Unidos",
    incoterm="DDP",                    # FOB | CFR | CIF | DDP
    volumen_ton=20.0,
    costo_produccion_cop_ton=5_500_000.0,
    costos_fijos_cop=25_000_000.0,     # transporte interno + portuarios origen
    comision_pct=0.03,                 # comisión comercial sobre ingresos
    plazo_pago_dias=60,                # días hasta el pago del comprador
    tasa_financiera_ea=0.18,           # costo de capital de trabajo, E.A.
)

VARIABLES = {
    "precio_usd_ton": VariableAleatoria(
        nombre="precio_usd_ton", distribucion="lognormal",
        parametros={"media": 2_500.0, "desviacion": 300.0},
        fuente="ILUSTRATIVO — calibrar con serie propia / precios DANE",
        unidad="USD/ton",
    ),
    "trm": VariableAleatoria(
        nombre="trm", distribucion="lognormal",
        parametros={"media": 4_100.0, "desviacion": 250.0},
        fuente="ILUSTRATIVO — producción: bootstrap de la TRM oficial "
               "(Banco de la República)",
        unidad="COP/USD",
    ),
    "flete_usd": VariableAleatoria(
        nombre="flete_usd", distribucion="pert",
        parametros={"minimo": 3_200.0, "moda": 4_300.0, "maximo": 7_500.0},
        fuente="ILUSTRATIVO — producción: cotizaciones navieras",
        unidad="USD/envío",
    ),
    "seguro_usd": VariableAleatoria(
        nombre="seguro_usd", distribucion="constante",
        parametros={"valor": 350.0},
        fuente="ILUSTRATIVO — producción: póliza cotizada",
        unidad="USD/envío",
    ),
    "merma_pct": VariableAleatoria(
        nombre="merma_pct", distribucion="beta",
        parametros={"alfa": 2.0, "beta": 18.0, "minimo": 0.0, "maximo": 0.20},
        fuente="ILUSTRATIVO — producción: histórico de calidad propio",
        unidad="fracción",
    ),
    "arancel_pct": VariableAleatoria(
        nombre="arancel_pct", distribucion="discreta",
        parametros={"valores": [0.00, 0.05, 0.10],
                    "probabilidades": [0.85, 0.10, 0.05]},
        fuente="ILUSTRATIVO — producción: arancel vigente por subpartida "
               "(consulta DIAN) + escenarios de política",
        unidad="fracción ad valorem",
    ),
}

# Correlaciones de rango entre insumos: (var_a, var_b, rho). La magnitud
# 0.30 es JUICIO EXPERTO: recalíbrela con series históricas.
CORRELACIONES = [("precio_usd_ton", "flete_usd", 0.30)]

# Cobertura cambiaria: None, o por ejemplo
# CoberturaForward(pct_cubierto=0.5, tasa_forward=4_100.0)
COBERTURA = None"""))

# ---------------------------------------------------------------- ejecutar
celdas.append(nbf.v4.new_markdown_cell(
    "## ▶️ EJECUTAR — smoke test + simulación + reporte ejecutivo"
))

celdas.append(nbf.v4.new_code_cell("""\
# ══ EJECUTAR (no editar) ══
config = ConfigSimulacion(
    ficha=FICHA, variables=VARIABLES, correlaciones=CORRELACIONES,
    cobertura=COBERTURA, n_simulaciones=N_SIMULACIONES,
    semilla=SEMILLA, workspace=WORKSPACE,
)
ejecutar_smoke_test(config)          # si algo está mal, falla en segundos
simulador = SimuladorRiesgoExportador(config)
resultado = simulador.ejecutar(forzar=FORZAR_RECALCULO)
print(generar_reporte_ejecutivo(resultado, config))"""))

# ---------------------------------------------------------------- graficos
celdas.append(nbf.v4.new_markdown_cell(
    "## 📊 Gráficos de decisión\n\n"
    "1. **Distribución y excedencia**: la forma completa del resultado, "
    "no un promedio.\n2. **Tornado**: qué variable mueve la utilidad "
    "(dónde negociar/cubrir).\n3. **Riesgo condicional**: P(pérdida) por "
    "quintil de cada insumo dominante."
))
celdas.append(nbf.v4.new_code_cell(
    "fig1 = figura_distribucion(resultado)\nplt.show()"
))
celdas.append(nbf.v4.new_code_cell(
    "fig2 = figura_tornado(resultado)\nplt.show()"
))
celdas.append(nbf.v4.new_code_cell(
    "fig3 = figura_riesgo_condicional(resultado)\nplt.show()"
))

# ---------------------------------------------------------------- benchmark
celdas.append(nbf.v4.new_markdown_cell(
    "## ⏱️ Benchmark (opcional)\n\nLa propuesta original afirmaba "
    "\"1 millón de escenarios en menos de un minuto\" sin evidencia. "
    "Esta celda lo convierte en un hecho medido en **su** sesión "
    "(referencia en el entorno de construcción: **8,9 s** end-to-end)."
))
celdas.append(nbf.v4.new_code_cell("""\
# OPCIONAL — medir 1.000.000 de escenarios end-to-end
import tempfile, time
from dataclasses import replace

with tempfile.TemporaryDirectory() as _tmp:
    _config_1m = replace(config, n_simulaciones=1_000_000, workspace=_tmp)
    _t0 = time.perf_counter()
    SimuladorRiesgoExportador(_config_1m).ejecutar(forzar=True)
    print(f"\\n⏱️ 1.000.000 escenarios end-to-end: "
          f"{time.perf_counter() - _t0:.2f} s")"""))

# ---------------------------------------------------------------- datos reales
celdas.append(nbf.v4.new_markdown_cell(
    "## 🔌 Conectar datos reales: TRM histórica por bootstrap\n\n"
    "Descargue la serie oficial de TRM del Banco de la República "
    "(https://www.banrep.gov.co/es/estadisticas/trm), guárdela como "
    "`trm_historica.csv` con una columna `trm` y súbala a la sesión "
    "(ícono de carpeta en Colab). La celda sustituye la lognormal "
    "ilustrativa por la distribución empírica de los datos."
))
celdas.append(nbf.v4.new_code_cell("""\
# PLANTILLA — bootstrap de TRM real (se activa solo si el CSV existe)
RUTA_TRM = Path("trm_historica.csv")
if RUTA_TRM.exists():
    serie_trm = pd.read_csv(RUTA_TRM)["trm"].dropna().to_numpy()
    VARIABLES["trm"] = VariableAleatoria(
        nombre="trm", distribucion="bootstrap",
        parametros={"datos": serie_trm},
        fuente="TRM oficial — Banco de la República (serie cargada)",
        unidad="COP/USD",
    )
    print(f"✅ TRM bootstrap con {serie_trm.size:,} observaciones. "
          f"Re-ejecute la celda EJECUTAR.")
else:
    print("ℹ️ No hay 'trm_historica.csv': se mantiene la lognormal "
          "ilustrativa. (Válido para demo, no para decisión.)")"""))

# ---------------------------------------------------------------- api ready
celdas.append(nbf.v4.new_markdown_cell(
    "## 🔗 Exportar resumen JSON (API-ready, Fase 2)\n\nEste es el mismo "
    "payload que servirá la API FastAPI a la app React: métricas, tornado, "
    "riesgo condicional e histograma pre-agregado (60 bins). **No** se "
    "envían los escenarios crudos al navegador (serían decenas de MB)."
))
celdas.append(nbf.v4.new_code_cell("""\
ruta_json = Path(WORKSPACE) / "resultado_api.json"
ruta_json.write_text(
    json.dumps(resultado.to_dict(), indent=2, ensure_ascii=False,
               default=str),
    encoding="utf-8",
)
print(f"💾 {ruta_json} · {ruta_json.stat().st_size / 1024:.0f} KB "
      f"— payload listo para la API")"""))

# ---------------------------------------------------------------- cierre
celdas.append(nbf.v4.new_markdown_cell("""\
## Plan de fases y advertencias de despliegue

- **Fase 0 (hoy):** este notebook + paquete `simulador_riesgo` con tests. ✔
- **Fase 1 (bloqueante):** calibración con fuentes reales y **backtesting** contra operaciones históricas. Sin esto, la herramienta no debe usarse para decidir ni presentarse a empresarios.
- **Fase 2:** API FastAPI que importa este mismo paquete + frontend React.
- **Fase 3:** despliegue. **Advertencia verificada:** Google Colab **prohíbe** en su FAQ usar los runtimes como hosting de servicios web y, en el tier gratuito, interactuar principalmente vía una interfaz web externa (https://research.google.com/colaboratory/faq.html). Colab + túnel sirve solo como demo efímera de minutos, nunca como despliegue. Railway ya no tiene tier gratuito real (https://docs.railway.com/reference/pricing/free-trial). Alternativas gratuitas legítimas: frontend estático en Cloudflare Pages/Vercel + backend en Render Free (https://render.com/docs/free) o Hugging Face Spaces (https://huggingface.co/docs/hub/spaces).

**Disclaimer final:** herramienta de exploración de riesgo bajo supuestos declarados. No constituye asesoría financiera, cambiaria, aduanera ni legal.
"""))

nb["cells"] = celdas
nb["metadata"]["language_info"] = {"name": "python"}
nb["metadata"]["colab"] = {"provenance": [], "name": "Simulador_Riesgo_Exportador"}

nbf.validate(nb)
SALIDA.write_text(nbf.writes(nb), encoding="utf-8")
print(f"✅ Notebook válido (nbformat) → {SALIDA} "
      f"({SALIDA.stat().st_size / 1024:.0f} KB, {len(celdas)} celdas)")
