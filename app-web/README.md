# Simulador de Riesgo y Margen Exportador — Aplicación web

**v1.2.0** · React 19 + TypeScript + Vite · cálculo Monte Carlo 100 % en el
navegador (Web Worker): sin backend, sin enviar datos a ningún servidor,
desplegable como sitio estático gratuito.

Es el puerto verificado del paquete Python `simulador_riesgo` v1.0.0 (Fase
0): mismas fórmulas, mismas validaciones pedagógicas, mismos entregables
(P(pérdida), P10/P50/P90, VaR/CVaR 95 %, TRM crítica, tornado, riesgo
condicional por quintiles, reporte ejecutivo con límites).

## Probar en Visual Studio Code

Requisitos: Node.js 20+ (probado con Node 22) y npm.

```bash
npm install        # instala dependencias (una sola vez)
npm run dev        # servidor de desarrollo → http://localhost:5173
```

Otros comandos:

```bash
npm test           # suite completa: 47 pruebas (motor + componentes + persistencia)
npm run build      # compilación de producción (tsc estricto + Vite) → dist/
npm run preview    # sirve dist/ localmente para inspección final
npm run lint       # oxlint (0 advertencias, 0 errores)
```

La app abre con el **caso demo ilustrativo** (20 ton de aguacate hass →
EE. UU., DDP). Mientras alguna variable conserve la fuente «ILUSTRATIVO», un
banner permanente (con el conteo exacto, p. ej. «4 de 6 variables») advierte
que los resultados no sirven para decidir, con enlace directo a la guía de
calibración en `/metodologia`. La honestidad del modelo es parte de la
interfaz, no una nota al pie.

## Estado de verificación (2026-07-07, ejecutado en clon limpio)

| Verificación | Resultado |
|---|---|
| `npm test` (vitest) | **47/47** pruebas superadas |
| `npm run build` (TypeScript estricto + Vite) | Sin errores |
| `npm run lint` (oxlint, 103 reglas) | 0 advertencias, 0 errores |
| Reproducido en directorio virgen (`npm install` desde cero) | Sí |

Qué prueban esas 47 pruebas, por archivo:

1. **`tests/cuantiles.test.ts`** (12): cada función cuantil (normal Acklam,
   lognormal, PERT/beta vía `@stdlib/stats-base-dists-beta-quantile`,
   triangular, uniforme, discreta, normal truncada) reproduce los valores
   exactos de scipy con error relativo < 1e-6 (goldens en
   `src/golden/golden.json`, generados por el paquete Python).
2. **`tests/paridad.test.ts`** (9): 4 configuraciones (demo DDP, FOB,
   cobertura total, café CIF con dos correlaciones) corridas a 300.000
   escenarios contra goldens de **1.000.000** de escenarios del motor
   Python, más comportamiento: arancel ~ Normal rechazado, FOB ignora
   arancel, cobertura total anula la TRM, correlaciones incompatibles
   fallan, reproducibilidad exacta por semilla.
3. **`tests/componentes.test.tsx`** (7, React Testing Library): el texto
   institucional exacto se renderiza, la navegación a `/metodologia`
   funciona, el logotipo tiene texto alternativo, el aviso institucional
   deslinda responsabilidad, el banner de no-calibrado muestra el conteo,
   los botones de guardar/cargar existen, la página de metodología
   responde "¿qué debo hacer de mi parte?".
4. **`tests/parseSerie.test.ts`** (13): el parser de series pegadas
   interpreta correctamente coma decimal colombiana («3.909,50»), formato
   estadounidense, miles, listas pegadas sin espacios, símbolos de moneda,
   multilínea de Excel, y rechaza basura no numérica sin descartarla en
   silencio.
5. **`tests/configArchivo.test.ts`** (6): ciclo guardar→cargar produce una
   configuración idéntica; se rechaza JSON corrupto, configuración con
   variable faltante y bootstrap con menos de 30 datos, con el mismo
   validador del motor.

Nota de paridad honesta: el RNG es propio (mulberry32 + inversa normal), no
el PCG64 de numpy, así que la equivalencia Python↔TypeScript es
**estadística** (mismas distribuciones y fórmulas, métricas iguales dentro
del error muestral), no bit a bit. Para auditoría bit a bit, la fuente de
verdad sigue siendo el paquete Python.

## Arquitectura

```
src/
  engine/            Motor puro en TypeScript (sin React: portable y testeable)
    types.ts         Esquema espejo de las dataclasses Python
    rng.ts           mulberry32 + inversa normal de Acklam + CDF normal
    quantiles.ts     Fábrica de funciones cuantil (10 distribuciones)
    linalg.ts        Matriz de correlación + Cholesky (falla si no es PSD)
    validacion.ts    Fail-fast de configuración y rangos económicos
    modelo.ts        Modelo financiero (Incoterms, cobertura, TRM crítica)
    metricas.ts      Percentiles numpy-linear, VaR/CVaR, Spearman, quintiles
    simulador.ts     Orquestador (cópula gaussiana → modelo → métricas)
  worker/            Web Worker: la UI nunca se congela (hasta 1M escenarios)
  hooks/             useSimulacion: ciclo de vida del worker
  pages/
    Metodologia.tsx  Método, 10 distribuciones, guía de calibración por
                     variable (fuente real + cómo modelarla), glosario
  components/
    Encabezado.tsx   Texto institucional + logo real + nav (router)
    AvisoInstitucional.tsx  Deslinde de responsabilidad, uso interno
    PieLegal.tsx     Límites del modelo + fuentes oficiales (BanRep/DIAN/DANE)
    formulario/      Ficha, variables, correlaciones, cobertura, guardar/cargar
    resultados/      Veredicto, banda de escenarios, KPIs, 4 gráficos,
                     reporte ejecutivo, export JSON y export PPTX
  utils/
    exportarResultados.ts  Export a PowerPoint (pptxgenjs) con aviso institucional
    configArchivo.ts       Serializar/parsear config con validación fail-fast
    parseSerie.ts          Parser de series (coma decimal es-CO, miles, listas)
    formato.ts             Formato es-CO, etiquetas legibles
  data/presets.ts    Caso demo (espejo de demo.py)
  golden/golden.json Contratos de paridad generados por Python/scipy
tests/               vitest: motor + componentes + parser + persistencia
```

Decisión de arquitectura — por qué **sin backend**: el modelo evalúa 100.000
escenarios en ~1-2 s dentro del navegador. Un backend agregaría costo de
operación, arranques fríos (Render Free duerme a los 15 min:
https://render.com/docs/free) y una superficie de fallo, sin aportar nada al
caso de uso actual. El botón «Descargar resultado (JSON)» produce el mismo
contrato que serviría una futura API FastAPI (que importaría el paquete
Python: `resultado.to_dict()`), de modo que migrar a backend después es un
cambio de transporte, no de modelo. Recuerde: Google Colab **no** es una
plataforma de despliegue (su FAQ prohíbe servir web apps:
https://research.google.com/colaboratory/faq.html).

Ruteo con **HashRouter** (no BrowserRouter), a propósito: funciona idéntico
en Cloudflare Pages, Vercel y GitHub Pages —incluso bajo subruta— sin reglas
de rewrite ni 404 al recargar `/metodologia`. El costo es un `#` en la URL;
para una herramienta interna, esa robustez de despliegue lo vale.

## Identidad visual

Tokens en `src/index.css` (`:root`): navy océano `#011627`, ámbar
`#ffa400` — **paleta real de la app de producción de ProColombia** (Modelo
de Potencialidad de Exportaciones), tomada de su hoja de estilos oficial.
Tipografías Jost (display) y Maven Pro (cuerpo), igual que esa app; IBM Plex
Mono se mantiene para las cifras (legibilidad de datos — desviación
deliberada). El logotipo oficial (Ministerio de Comercio + ProColombia, SVG)
está en `src/assets/logos/` y se usa en el encabezado. Para adoptar
cualquier ajuste de marca futuro, los tokens y el logotipo se cambian en un
solo lugar cada uno (`src/index.css` y `src/components/Encabezado.tsx`).

## Despliegue gratuito (cuando se autorice)

Es un sitio 100 % estático (`npm run build` → `dist/`); tres rutas, todas
sin servidores propios ni arranques fríos (guía oficial de Vite:
https://vite.dev/guide/static-deploy):

1. **Cloudflare Pages — lo más rápido, sin repositorio.** En
   https://pages.cloudflare.com/ → *Upload assets* → arrastre el contenido
   de `dist/` (o el zip `simulador-riesgo-app_v1.2_dist.zip` ya compilado).
   El archivo `dist/_headers` incluido aplica cabeceras de seguridad básicas.
2. **Vercel — con repositorio.** Suba este código a GitHub →
   https://vercel.com/new → *Import* → Vercel detecta el preset **Vite**
   (build `npm run build`, salida `dist`) → *Deploy*. Cada push
   redespliega.
3. **GitHub Pages — workflow incluido.** Este repositorio trae
   `.github/workflows/desplegar-github-pages.yml`: corre `npm ci`, **la
   suite completa de pruebas** y el build con `--base` automático para la
   subruta del repositorio, y publica en
   `https://<usuario>.github.io/<repositorio>/`. Único requisito (una
   vez): *Settings → Pages → Source: GitHub Actions*. Si prefiere compilar
   a mano para una subruta: `npm run build -- --base="/repositorio/"`.

Para **demos efímeras** (mostrar la app 20 minutos sin desplegar nada)
existe el notebook `Demo_Efimera_Simulador_Colab_Cloudflare.ipynb`: sirve
el `dist` desde un Colab gratuito con URL temporal de Cloudflare, leyendo
directamente desde Google Drive. Lea sus advertencias: no es, ni puede ser,
un despliegue.

Al ser cálculo local, ningún dato de la operación sale del equipo del
usuario — argumento relevante para información comercial sensible.

## Uso real: guardar, cargar y calibrar

Desde v1.2, la configuración calibrada se guarda como archivo JSON
(«Guardar configuración») y se recupera («Cargar configuración…») sin
retipear nada, con validación fail-fast al cargar. El runbook completo de
puesta en producción (calibrar cada variable con fuente real, guardar,
backtesting, gobernanza) está en la sección 16 del
`MANUAL_FRONTEND_App_Web.md`.

## Límites y siguiente paso obligatorio

Los parámetros del demo son ilustrativos. **Antes de mostrar esto a
empresarios o usarlo para decidir, la Fase 1 (calibración con fuentes reales
y backtesting contra operaciones históricas) sigue pendiente y es
bloqueante.** Fuentes: TRM — Banco de la República
(https://www.banrep.gov.co/, página general — el enlace directo a la serie
cambia con frecuencia y se rompe); arancel por subpartida — DIAN
(https://www.dian.gov.co/); estadísticas de exportación — DANE
(https://www.dane.gov.co/index.php/estadisticas-por-tema/comercio-internacional/exportaciones).
