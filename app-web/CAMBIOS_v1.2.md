# Cambios v1.2 — puesta en uso real

Objetivo: cerrar las brechas de PRODUCTO que impedían el flujo de un
usuario real con datos reales. Importante: la calibración y el backtesting
siguen siendo trabajo de datos y proceso del equipo, no de software — ver
el runbook (sección 16 del manual de frontend).

## Qué cambió

1. **Guardar / cargar configuración (JSON).** Dos botones nuevos en el
   panel. «Guardar» descarga la configuración completa (parámetros,
   fuentes, correlaciones, cobertura, semilla) con metadatos de auditoría
   (versión del modelo y fecha). «Cargar» la restaura, validándola con el
   MISMO validador del motor al momento de cargar: un archivo corrupto,
   con variables faltantes o con bootstrap insuficiente se rechaza con el
   mensaje pedagógico del motor, no revienta al simular. Esto convierte la
   herramienta de "demo que se reinicia" a "activo de trabajo": se calibra
   una vez y se reutiliza.

2. **Parser de series robusto al formato colombiano.** Bug real corregido:
   el parser anterior leía «3909,50» como DOS números (3909 y 50) —
   corrupción silenciosa al pegar la TRM real del Banco de la República.
   El nuevo parser interpreta coma decimal, punto de miles, formato
   estadounidense, listas pegadas, símbolos de moneda y multilínea de
   Excel, con reglas deterministas documentadas y 13 pruebas que fijan el
   contrato. Aplica al Bootstrap (series históricas) y a la distribución
   Discreta.

3. **Banner de calibración accionable.** Ahora indica el conteo exacto
   («N de 6 variables»), enlaza directo a la guía de calibración en
   /metodologia y recuerda guardar la configuración al terminar.

4. **Metodología actualizada** con el flujo de trabajo real (calibrar →
   guardar → recargar → pegar series con coma decimal).

## Calidad

- **47 pruebas** pasan (antes 27): 21 motor + 7 componentes + 13 parser +
  6 persistencia. TypeScript estricto 0 errores; lint 0 advertencias.
- Motor **intacto**: cero cambios en `src/engine/` — la paridad con Python
  y sus goldens siguen válidos sin regenerar nada. `VERSION_MODELO` no
  cambia porque el modelo no cambió; la versión de la app sube a 1.2.0.

## Lo que esta versión NO hace (a propósito)

- No trae la TRM automáticamente por API. La app calcula 100 % local y sin
  red por diseño (dato sensible no sale del equipo); además, una
  integración de red no podía verificarse en este entorno, y aquí no se
  entrega código sin verificar. El camino manual (descargar CSV → pegar)
  está soportado y documentado; una integración con la API de
  https://www.datos.gov.co/ queda como decisión futura consciente, con el
  costo de romper el "cero red".
- No agrega backend, cuentas ni guardado en la nube: el archivo JSON es
  del usuario, deliberadamente.
