# Cambios v1.1 — mejoras institucionales y de producto

Iteración sobre la app React tomando lo transferible de la app de
producción de ProColombia (Modelo de Potencialidad), sin cargo-cultear lo
inaplicable (backend/Snowflake/Docker: esta app corre 100 % en el navegador
a propósito).

## Qué cambió

1. **Página de metodología** (`/metodologia`, vía react-router). Explica el
   método, las 10 distribuciones (cuándo usar cada una), cómo se usa la
   configuración, y una **guía de calibración por variable** que responde
   "¿qué debo hacer de mi parte?": de dónde sacar cada dato real y cómo
   modelarlo. Incluye glosario y límites del modelo.

2. **Marca institucional real de ProColombia**. Paleta alineada a la app de
   producción (`#011627` ocean-dark, `#ffa400` ámbar, `#fdfffc`), tipografías
   Jost + Maven Pro, y el logotipo oficial Ministerio de Comercio +
   ProColombia en el encabezado (SVG en `src/assets/logos/`). Nota: se
   mantiene IBM Plex Mono para las cifras (legibilidad de datos), una
   desviación deliberada respecto de la app de referencia.

3. **Enlace TRM corregido**. El enlace directo a la serie TRM del BanRep
   estaba roto; ahora apunta a la página general (estable). **Archivo a
   editar en el futuro: `src/components/PieLegal.tsx`** (la URL está
   comentada ahí mismo).

4. **Texto institucional del encabezado**: ahora "Gerencia de Inteligencia
   Comercial · Coordinación de Analítica · Herramienta interna de análisis".

5. **Botón de descarga de resultados en PowerPoint** (`.pptx`, generado en
   el navegador con pptxgenjs). Cuatro diapositivas: portada (con aviso de
   parámetros no calibrados si aplica), veredicto + KPIs, tornado de
   sensibilidad, y límites del modelo + aviso institucional. Incluye SIEMPRE
   las advertencias y el deslinde de responsabilidad de ProColombia: un
   archivo no puede salir de la herramienta sin ellas. Se mantiene también
   la descarga JSON.

6. **Aviso institucional** (`AvisoInstitucional.tsx`): sección visible de
   deslinde de responsabilidad, uso interno estricto, adaptada a lo que la
   herramienta efectivamente hace. Se mantiene el texto exacto de "Límites
   del modelo" en el pie.

## Calidad

- **27 pruebas** pasan (21 del motor + 6 nuevas de componente con React
  Testing Library). Las de componente verifican que el texto institucional,
  el banner de no-calibrado y el aviso de deslinde se **renderizan** de
  verdad. La app de referencia de ProColombia no tiene tests de frontend.
- TypeScript estricto: 0 errores. Lint (oxlint): 0 advertencias.
- Ruteo con HashRouter: despliega sin configuración en Cloudflare Pages,
  Vercel y GitHub Pages (incluso bajo subruta), sin 404 al recargar.

## Lo que NO se tomó de la app de referencia (y por qué)

- **Backend FastAPI, Snowflake, Docker, Railway**: esta app calcula en el
  navegador a propósito (ningún dato sale del equipo). Añadirlos sería
  cargo-culting.
- **CRA + craco**: el stack actual (Vite + TypeScript estricto) es superior;
  no se degradó para "parecerse".
