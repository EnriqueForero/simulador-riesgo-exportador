/**
 * Exportación de resultados a PowerPoint (.pptx), generada 100 % en el
 * navegador con pptxgenjs — mismo motor y estilo del mazo institucional
 * del proyecto. Incluye SIEMPRE los límites del modelo y el aviso
 * institucional de deslinde de responsabilidad de ProColombia: un
 * archivo que sale de la herramienta no debe poder circular sin esas
 * advertencias.
 */

import pptxgen from 'pptxgenjs';

import type { ConfigSimulacion, ResultadoSimulacion } from '../engine/types';
import {
  ETIQUETAS_VARIABLE,
  fmtCop,
  fmtNum,
  fmtPct,
} from './formato';

// Paleta institucional (hex sin '#', como exige pptxgenjs).
const C = {
  tinta: '011627',
  cinta: 'FFA400',
  blanco: 'FFFFFF',
  papel: 'F5F8FA',
  perdida: 'C8102E',
  ganancia: '157A4A',
  gris: '5A6B78',
  crema: 'FDFFFC',
};
const FUENTE = 'Jost';
const FUENTE_CUERPO = 'Maven Pro';

const AVISO_INSTITUCIONAL =
  'AVISO INSTITUCIONAL — USO INTERNO ESTRICTO DE PROCOLOMBIA. No debe ' +
  'circularse externamente. Este material fue elaborado con fines ' +
  'exclusivamente informativos y orientativos a partir de los supuestos ' +
  'declarados en la configuración. No constituye asesoría legal, ' +
  'financiera, tributaria, comercial, de inversión ni de ninguna otra ' +
  'índole profesional. En la máxima medida permitida por la ley, ni ' +
  'ProColombia ni sus directivos, colaboradores o contratistas serán ' +
  'responsables por daños o perjuicios derivados del uso, interpretación ' +
  'o confianza depositada en esta información. El lector asume de manera ' +
  'exclusiva la responsabilidad y el riesgo de dicho uso, y debe verificar ' +
  'de forma independiente los datos antes de fundamentar cualquier decisión.';

const LIMITES_MODELO =
  'Esta herramienta estima la distribución de utilidad de una operación ' +
  'bajo los supuestos declarados. No predice el futuro, no calcula una ' +
  '«probabilidad de éxito exportador», no garantiza rentabilidad y no ' +
  'sustituye asesoría financiera, cambiaria, aduanera ni legal. Si los ' +
  'insumos no están calibrados con fuentes verificables, el resultado es ' +
  'solo un ejercicio ilustrativo. Simplificaciones declaradas: base ' +
  'gravable del arancel aproximada por el valor de la mercancía, Incoterms ' +
  'reducidos a FOB/CFR/CIF/DDP y costo financiero aplicado sobre costos COP.';

function hayIlustrativo(config: ConfigSimulacion): boolean {
  return Object.values(config.variables).some((v) =>
    v.fuente.toUpperCase().includes('ILUSTRATIVO'),
  );
}

/** Descarga un .pptx con los resultados de la simulación. */
export async function exportarResultadosPptx(
  resultado: ResultadoSimulacion,
  config: ConfigSimulacion,
): Promise<void> {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE';
  pres.author = 'ProColombia — Gerencia de Inteligencia Comercial';
  pres.title = 'Simulador de Riesgo y Margen Exportador — Resultados';

  const m = resultado.metricas;
  const meta = resultado.metadatos;
  const ilustrativo = hayIlustrativo(config);

  // ── Portada ────────────────────────────────────────────────────────
  const s1 = pres.addSlide();
  s1.background = { color: C.tinta };
  s1.addText('GERENCIA DE INTELIGENCIA COMERCIAL · COORDINACIÓN DE ANALÍTICA', {
    x: 0.6, y: 0.7, w: 12, h: 0.3, fontFace: FUENTE_CUERPO, fontSize: 11,
    color: C.cinta, bold: true, charSpacing: 1.5,
  });
  s1.addText('Simulador de Riesgo\ny Margen Exportador', {
    x: 0.6, y: 1.5, w: 11, h: 2, fontFace: FUENTE, fontSize: 40, bold: true,
    color: C.blanco, lineSpacingMultiple: 1.05,
  });
  s1.addText('Resultados de la simulación', {
    x: 0.6, y: 3.5, w: 10, h: 0.5, fontFace: FUENTE_CUERPO, fontSize: 18,
    italic: true, color: 'B9C6D0',
  });
  s1.addShape(pres.ShapeType.rect, {
    x: 0.62, y: 3.35, w: 1.1, h: 0.06, fill: { color: C.cinta },
    line: { type: 'none' },
  });
  s1.addText(
    `${meta.producto} → ${meta.mercadoDestino}  ·  ${meta.incoterm}  ·  ` +
    `${fmtNum(m.nEscenarios)} escenarios  ·  semilla ${meta.semilla}`,
    {
      x: 0.6, y: 6.4, w: 12, h: 0.4, fontFace: 'Courier New', fontSize: 12,
      color: '8FA3B5',
    },
  );
  if (ilustrativo) {
    s1.addShape(pres.ShapeType.roundRect, {
      x: 0.6, y: 5.2, w: 12.1, h: 0.9, fill: { color: '3A2E0A' },
      line: { color: C.cinta, width: 1 }, rectRadius: 0.06,
    });
    s1.addText(
      '⚠  PARÁMETROS NO CALIBRADOS: una o más variables siguen marcadas ' +
      'como ILUSTRATIVO. Estos resultados sirven para explorar el método, ' +
      'no para decidir ni presentar a terceros.',
      {
        x: 0.8, y: 5.28, w: 11.7, h: 0.75, fontFace: FUENTE_CUERPO,
        fontSize: 12, color: 'FFD98A', valign: 'middle',
      },
    );
  }

  // ── Veredicto + KPIs ───────────────────────────────────────────────
  const s2 = pres.addSlide();
  s2.background = { color: C.papel };
  s2.addText('Resultado central', {
    x: 0.6, y: 0.5, w: 10, h: 0.6, fontFace: FUENTE, fontSize: 26, bold: true,
    color: C.tinta,
  });
  s2.addShape(pres.ShapeType.rect, {
    x: 0.62, y: 1.15, w: 0.9, h: 0.05, fill: { color: C.cinta },
    line: { type: 'none' },
  });

  const alerta = m.probPerdida > config.umbralAlertaPerdida;
  s2.addShape(pres.ShapeType.roundRect, {
    x: 0.6, y: 1.5, w: 4, h: 2.2, fill: { color: C.tinta },
    line: { type: 'none' }, rectRadius: 0.1,
  });
  s2.addText(fmtPct(m.probPerdida), {
    x: 0.6, y: 1.75, w: 4, h: 1, fontFace: FUENTE, fontSize: 48, bold: true,
    color: C.cinta, align: 'center',
  });
  s2.addText('probabilidad de pérdida', {
    x: 0.6, y: 2.75, w: 4, h: 0.4, fontFace: FUENTE_CUERPO, fontSize: 13,
    color: 'B9C6D0', align: 'center',
  });
  s2.addText(
    alerta ? '● Supera el umbral de alerta' : '● Dentro del umbral de alerta',
    {
      x: 0.6, y: 3.15, w: 4, h: 0.4, fontFace: FUENTE_CUERPO, fontSize: 12,
      color: alerta ? 'FF8A9B' : '7FD0A5', align: 'center', bold: true,
    },
  );

  const kpis: Array<[string, string, string]> = [
    ['Utilidad mediana', fmtCop(m.mediana), `Media ${fmtCop(m.media)}`],
    ['Rango P10–P90', fmtCop(m.percentiles.p10), `a ${fmtCop(m.percentiles.p90)}`],
    ['VaR 95 %', fmtCop(m.var95), 'Pérdida de cola (5 % peor)'],
    ['CVaR 95 %', fmtCop(m.cvar95), 'Severidad esperada en la cola'],
    ['Margen mediano', fmtPct(m.margenMedianoPct), 'Sobre ingresos'],
    [
      'TRM crítica (P50)',
      m.trmCriticaP50 !== null ? `${fmtNum(m.trmCriticaP50)} COP/USD` : 'No aplica',
      'Punto de equilibrio cambiario',
    ],
  ];
  kpis.forEach((k, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 5 + col * 2.75;
    const y = 1.5 + row * 1.15;
    s2.addShape(pres.ShapeType.roundRect, {
      x, y, w: 2.6, h: 1.0, fill: { color: C.crema },
      line: { color: 'D5DEE5', width: 1 }, rectRadius: 0.06,
    });
    s2.addText(k[0].toUpperCase(), {
      x: x + 0.15, y: y + 0.12, w: 2.3, h: 0.3, fontFace: FUENTE_CUERPO,
      fontSize: 9, bold: true, color: C.gris, charSpacing: 0.5,
    });
    s2.addText(k[1], {
      x: x + 0.15, y: y + 0.38, w: 2.3, h: 0.35, fontFace: 'Courier New',
      fontSize: 14, bold: true, color: C.tinta,
    });
    s2.addText(k[2], {
      x: x + 0.15, y: y + 0.72, w: 2.3, h: 0.25, fontFace: FUENTE_CUERPO,
      fontSize: 8, color: C.gris,
    });
  });

  // ── Tornado (sensibilidad) ─────────────────────────────────────────
  const s3 = pres.addSlide();
  s3.background = { color: C.papel };
  s3.addText('¿Qué mueve el resultado?', {
    x: 0.6, y: 0.5, w: 11, h: 0.6, fontFace: FUENTE, fontSize: 26, bold: true,
    color: C.tinta,
  });
  s3.addText('Correlación de Spearman de cada insumo con la utilidad', {
    x: 0.6, y: 1.1, w: 11, h: 0.4, fontFace: FUENTE_CUERPO, fontSize: 13,
    italic: true, color: C.gris,
  });
  s3.addChart(
    pres.ChartType.bar,
    [{
      name: 'rho',
      labels: resultado.tornado.map((t) => ETIQUETAS_VARIABLE[t.variable]),
      values: resultado.tornado.map((t) => Number(t.rhoSpearman.toFixed(3))),
    }],
    {
      x: 0.6, y: 1.8, w: 12, h: 5, barDir: 'bar',
      chartColors: resultado.tornado.map((t) =>
        t.rhoSpearman >= 0 ? C.ganancia : C.perdida,
      ),
      showValue: true, dataLabelFontFace: 'Courier New', dataLabelFontSize: 11,
      catAxisLabelFontFace: FUENTE_CUERPO, catAxisLabelFontSize: 12,
      valAxisMinVal: -1, valAxisMaxVal: 1,
      showLegend: false, showTitle: false,
    },
  );

  // ── Límites del modelo + Aviso institucional ───────────────────────
  const s4 = pres.addSlide();
  s4.background = { color: C.tinta };
  s4.addText('Límites del modelo y aviso institucional', {
    x: 0.6, y: 0.5, w: 12, h: 0.6, fontFace: FUENTE, fontSize: 24, bold: true,
    color: C.blanco,
  });
  s4.addShape(pres.ShapeType.rect, {
    x: 0.62, y: 1.15, w: 0.9, h: 0.05, fill: { color: C.cinta },
    line: { type: 'none' },
  });
  s4.addText('LÍMITES DEL MODELO', {
    x: 0.6, y: 1.5, w: 12, h: 0.3, fontFace: FUENTE_CUERPO, fontSize: 12,
    bold: true, color: C.cinta, charSpacing: 1,
  });
  s4.addText(LIMITES_MODELO, {
    x: 0.6, y: 1.85, w: 12.1, h: 1.9, fontFace: FUENTE_CUERPO, fontSize: 12.5,
    color: 'D5DEE5', lineSpacingMultiple: 1.1, valign: 'top',
  });
  s4.addShape(pres.ShapeType.roundRect, {
    x: 0.6, y: 3.9, w: 12.1, h: 3.1, fill: { color: '06121F' },
    line: { color: C.cinta, width: 1 }, rectRadius: 0.06,
  });
  s4.addText(AVISO_INSTITUCIONAL, {
    x: 0.85, y: 4.1, w: 11.6, h: 2.7, fontFace: FUENTE_CUERPO, fontSize: 11.5,
    color: 'C8D4DD', lineSpacingMultiple: 1.12, valign: 'top',
  });

  const fecha = new Date().toISOString().slice(0, 10);
  await pres.writeFile({
    fileName: `Simulador_Riesgo_Resultados_${fecha}.pptx`,
  });
}
