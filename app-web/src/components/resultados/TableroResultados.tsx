/**
 * Tablero de riesgo: veredicto (héroe), banda de escenarios, KPIs,
 * gráficos de decisión, reporte ejecutivo y exportación JSON del
 * resultado (mismo contrato que la futura API).
 */

import { useState } from 'react';

import type { ConfigSimulacion, ResultadoSimulacion } from '../../engine/types';
import { fmtCop, fmtNum, fmtPct } from '../../utils/formato';
import { exportarResultadosPptx } from '../../utils/exportarResultados';
import { BandaEscenarios } from './BandaEscenarios';
import {
  GraficoDistribucion,
  GraficoExcedencia,
  GraficoRiesgoCondicional,
  GraficoTornado,
} from './Graficos';
import { ReporteEjecutivo } from './ReporteEjecutivo';

function Kpi({
  etiqueta,
  valor,
  detalle,
  tonoPerdida,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  tonoPerdida?: boolean;
}) {
  return (
    <div className={`kpi${tonoPerdida ? ' kpi--perdida' : ''}`}>
      <p className="kpi__etiqueta">{etiqueta}</p>
      <p className="kpi__valor">{valor}</p>
      {detalle && <p className="kpi__detalle">{detalle}</p>}
    </div>
  );
}

function descargarJson(resultado: ResultadoSimulacion): void {
  const blob = new Blob([JSON.stringify(resultado, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `simulacion_${resultado.metadatos.timestampIso.replace(
    /[:.]/g,
    '-',
  )}.json`;
  enlace.click();
  URL.revokeObjectURL(url);
}

export function TableroResultados({
  resultado,
  config,
}: {
  resultado: ResultadoSimulacion;
  config: ConfigSimulacion;
}) {
  const m = resultado.metricas;
  const alerta = m.probPerdida > config.umbralAlertaPerdida;
  const [exportando, setExportando] = useState(false);

  async function descargarPptx() {
    setExportando(true);
    try {
      await exportarResultadosPptx(resultado, config);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('No se pudo generar el PPTX:', e);
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="tablero aparicion">
      <div className="tarjeta">
        <div className="veredicto">
          <div>
            <p className="veredicto__cifra">{fmtPct(m.probPerdida)}</p>
            <p className="veredicto__etiqueta">
              probabilidad de pérdida en esta operación
            </p>
            <span className="cinta" aria-hidden="true" />
            <p className="veredicto__meta">
              {resultado.metadatos.producto} →{' '}
              {resultado.metadatos.mercadoDestino} ·{' '}
              {resultado.metadatos.incoterm} ·{' '}
              {fmtNum(m.nEscenarios)} escenarios · semilla{' '}
              {resultado.metadatos.semilla} ·{' '}
              {fmtNum(resultado.duracionMs)} ms
            </p>
          </div>
          <span className={`sello ${alerta ? 'sello--alerta' : 'sello--ok'}`}>
            {alerta
              ? `Riesgo material (umbral ${fmtPct(
                  config.umbralAlertaPerdida,
                  0,
                )})`
              : `Dentro del umbral (${fmtPct(
                  config.umbralAlertaPerdida,
                  0,
                )})`}
          </span>
        </div>
        <div style={{ marginTop: 18 }}>
          <BandaEscenarios metricas={m} />
        </div>
      </div>

      <div className="kpis">
        <Kpi
          etiqueta="Utilidad mediana"
          valor={fmtCop(m.mediana)}
          detalle={`Media ${fmtCop(m.media)}`}
        />
        <Kpi
          etiqueta="Rango P10–P90"
          valor={`${fmtCop(m.percentiles.p10)}`}
          detalle={`a ${fmtCop(m.percentiles.p90)}`}
        />
        <Kpi
          etiqueta="VaR 95 %"
          valor={fmtCop(m.var95)}
          detalle="Pérdida excedida solo el 5 % de las veces"
          tonoPerdida
        />
        <Kpi
          etiqueta="CVaR 95 %"
          valor={fmtCop(m.cvar95)}
          detalle="Pérdida esperada en el 5 % peor"
          tonoPerdida
        />
        <Kpi
          etiqueta="Margen mediano"
          valor={fmtPct(m.margenMedianoPct)}
          detalle="Sobre ingresos en COP"
        />
        <Kpi
          etiqueta="TRM crítica (P50)"
          valor={
            m.trmCriticaP50 !== null
              ? `${fmtNum(m.trmCriticaP50)} COP/USD`
              : 'No aplica'
          }
          detalle={
            m.trmCriticaP50 !== null
              ? `P90: ${
                  m.trmCriticaP90 !== null ? fmtNum(m.trmCriticaP90) : '—'
                } COP/USD`
              : 'Cobertura total o exposición no positiva'
          }
        />
      </div>

      <div className="graficos">
        <div className="tarjeta tarjeta--ancha">
          <h2 className="tarjeta__titulo">Distribución de utilidad</h2>
          <span className="cinta cinta--corta" aria-hidden="true" />
          <p className="tarjeta__nota">
            La forma completa del resultado, no un promedio. Rojo: escenarios
            en pérdida.
          </p>
          <GraficoDistribucion resultado={resultado} />
        </div>
        <div className="tarjeta">
          <h2 className="tarjeta__titulo">Probabilidad de excedencia</h2>
          <span className="cinta cinta--corta" aria-hidden="true" />
          <p className="tarjeta__nota">P(utilidad &gt; x) para cada nivel x.</p>
          <GraficoExcedencia resultado={resultado} />
        </div>
        <div className="tarjeta">
          <h2 className="tarjeta__titulo">Tornado de sensibilidad</h2>
          <span className="cinta cinta--corta" aria-hidden="true" />
          <p className="tarjeta__nota">
            Qué variable mueve la utilidad: dónde negociar, fijar o cubrir.
          </p>
          <GraficoTornado resultado={resultado} />
        </div>
        <div className="tarjeta tarjeta--ancha">
          <h2 className="tarjeta__titulo">¿Dónde se concentra el riesgo?</h2>
          <span className="cinta cinta--corta" aria-hidden="true" />
          <p className="tarjeta__nota">
            P(pérdida) por quintil de las variables dominantes; la línea
            punteada es la probabilidad global.
          </p>
          <GraficoRiesgoCondicional resultado={resultado} />
        </div>
      </div>

      <div className="tarjeta">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 className="tarjeta__titulo">Reporte ejecutivo</h2>
            <span className="cinta cinta--corta" aria-hidden="true" />
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="boton--enlace boton--pptx"
              onClick={descargarPptx}
              disabled={exportando}
            >
              {exportando ? 'Generando…' : 'Descargar presentación (PPTX)'}
            </button>
            <button
              type="button"
              className="boton--enlace"
              onClick={() => descargarJson(resultado)}
            >
              Descargar resultado (JSON)
            </button>
          </div>
        </div>
        <ReporteEjecutivo resultado={resultado} config={config} />
      </div>
    </div>
  );
}
