# Simulador de Riesgo y Margen Exportador — v1.0.0

Motor Monte Carlo para estimar la **distribución de utilidad** de una operación de
exportación bajo incertidumbre (precio, TRM, flete, merma, escenarios arancelarios),
con correlaciones entre insumos, métricas de riesgo (P(pérdida), P10/P50/P90,
VaR/CVaR 95 %, TRM crítica), tornado de sensibilidad y reporte ejecutivo con límites
explícitos.

Es la implementación **corregida** de la propuesta "Exporta Seguro", según el
documento de observaciones: no vende "probabilidad de éxito"; estima **margen bajo
incertidumbre con supuestos trazables**.

## Estado de verificación (2026-07-03)

| Verificación | Resultado |
|---|---|
| Suite de tests (`python tests/test_pipeline.py`) | 5/5 superados |
| Linter `ruff` (reglas E, F, W, I, B, RUF) | 0 errores |
| Notebook ejecutado de punta a punta en directorio limpio (nbclient) | 18/18 celdas, 0 errores |
| Benchmark 1.000.000 de escenarios end-to-end | 8,9 s |
| Corrida de referencia (demo, 100k, semilla 42) | P(pérdida) 8,2 %; mediana $32,0 M COP; VaR95 $5,3 M; CVaR95 $13,5 M |

Los tests incluyen dos verificaciones no negociables:
- `test_rechaza_arancel_normal`: el error metodológico de la propuesta original
  (arancel ~ Normal) **debe fallar** con mensaje pedagógico. El motor no simula
  basura con apariencia científica.
- Reproducibilidad exacta: misma semilla ⇒ resultados idénticos bit a bit.

## Estructura

```
Simulador_Riesgo_Exportador.ipynb   ← notebook Colab (autocontenido)
simulador_riesgo/
    config.py           dataclasses de configuración, validación fail-fast
    distribuciones.py   fábrica de funciones cuantil (10 distribuciones)
    modelo.py           modelo financiero (Incoterms, cobertura, TRM crítica)
    metricas.py         percentiles, VaR/CVaR, tornado, riesgo condicional
    motor.py            cópula gaussiana, checkpoints parquet, metadatos JSON
    reportes.py         gráficos + reporte ejecutivo con reglas transparentes
    validacion.py       smoke test del pipeline completo
    demo.py             caso aguacate corregido (parámetros ILUSTRATIVOS)
tests/test_pipeline.py  suite sin pytest (corre igual en Colab)
construir_notebook.py   generador del .ipynb (garantiza paridad con el paquete)
```

## Uso

**Colab:** subir `Simulador_Riesgo_Exportador.ipynb` → `Ejecutar todas` →
editar únicamente la celda **CONFIGURACIÓN** → re-ejecutar desde ahí.
Sin instalaciones: usa solo librerías preinstaladas en Colab.

**Local / API (Fase 2):**

```python
from simulador_riesgo import SimuladorRiesgoExportador, generar_reporte_ejecutivo
from simulador_riesgo.demo import construir_config_demo

config = construir_config_demo(n_simulaciones=100_000)
resultado = SimuladorRiesgoExportador(config).ejecutar()
print(generar_reporte_ejecutivo(resultado, config))
payload = resultado.to_dict()   # JSON-ready para la app React
```

## Plan de fases

- **Fase 0 — HOY (entregada):** paquete verificado + notebook Colab autocontenido.
- **Fase 1 — bloqueante antes de uso institucional:** calibración de cada variable
  con su fuente real (TRM: Banco de la República; arancel: DIAN por subpartida;
  precio/flete/merma: series del usuario) y **backtesting** contra operaciones
  históricas. Sin esto, no presentar a empresarios.
- **Fase 2:** API FastAPI que importa este mismo paquete (`resultado.to_dict()` ya
  es el contrato) + frontend React.
- **Fase 3 — despliegue (hechos verificados):**
  - Google Colab **prohíbe** usar sus runtimes como hosting de servicios web y, en
    el tier gratuito, interactuar principalmente vía una interfaz web externa:
    https://research.google.com/colaboratory/faq.html → Colab + túnel es solo demo
    efímera, nunca despliegue.
  - Railway ya no ofrece un tier gratuito real (trial único de USD 5 por 30 días):
    https://docs.railway.com/reference/pricing/free-trial
  - Opciones gratuitas legítimas: frontend estático en Cloudflare Pages / Vercel;
    backend en Render Free (con spin-down a los 15 min y arranque frío ~1 min:
    https://render.com/docs/free) o Hugging Face Spaces
    (https://huggingface.co/docs/hub/spaces).
  - Alternativa sin backend: computar el Monte Carlo en el navegador (100k
    iteraciones de este modelo son triviales en JS) con tests de paridad
    golden-master generados desde Python.

## Límites declarados (v1)

Base gravable del arancel aproximada por el valor de la mercancía; Incoterms
simplificados a FOB/CFR/CIF/DDP; correlación inducida de rango (aproximada);
costo financiero sobre costos COP (evita circularidad con TRM). Esta herramienta
estima distribuciones bajo supuestos declarados; **no** predice el futuro, **no**
garantiza rentabilidad y **no** sustituye asesoría financiera, cambiaria,
aduanera o legal.
