/**
 * Gráficos del tablero (recharts): distribución de utilidad, curva de
 * excedencia, tornado de sensibilidad y riesgo condicional por quintiles.
 * Cada gráfico expone un aria-label con su lectura ejecutiva.
 */

import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { ResultadoSimulacion } from '../../engine/types';
import {
  ETIQUETAS_VARIABLE,
  fmtCopCompacto,
  fmtNum,
  fmtPct,
} from '../../utils/formato';

const FUENTE_EJE = { fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' };
const COLORES_SERIES = ['#1f4fa3', '#b98600', '#12264d'];

export function GraficoDistribucion({
  resultado,
}: {
  resultado: ResultadoSimulacion;
}) {
  const { histograma } = resultado;
  const datos = useMemo(
    () =>
      histograma.conteos.map((conteo, i) => {
        const centro = (histograma.bordes[i] + histograma.bordes[i + 1]) / 2;
        return { centro, conteo, esPerdida: histograma.bordes[i + 1] <= 0 };
      }),
    [histograma],
  );
  const primerNoNegativo = datos.find((d) => !d.esPerdida)?.centro;
  const cruzaCero = datos.some((d) => d.esPerdida) && primerNoNegativo != null;

  return (
    <div
      role="img"
      aria-label={`Distribución de utilidad en ${fmtNum(
        resultado.metricas.nEscenarios,
      )} escenarios; ${fmtPct(
        resultado.metricas.probPerdida,
      )} caen en pérdida.`}
    >
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={datos} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borde-suave)" />
          <XAxis
            dataKey="centro"
            tickFormatter={(v) => fmtCopCompacto(Number(v))}
            interval={Math.max(1, Math.ceil(datos.length / 6))}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => fmtNum(Number(v))}
            width={58}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <Tooltip
            formatter={(valor: unknown) => [
              `${fmtNum(Number(valor))} escenarios`,
              'Frecuencia',
            ]}
            labelFormatter={(centro: unknown) =>
              `Utilidad ≈ ${fmtCopCompacto(Number(centro))}`
            }
          />
          {cruzaCero && (
            <ReferenceLine
              x={primerNoNegativo}
              stroke="var(--tinta)"
              strokeDasharray="4 3"
              label={{ value: '$0', position: 'top', fontSize: 11 }}
            />
          )}
          <Bar dataKey="conteo" isAnimationActive={false}>
            {datos.map((d, i) => (
              <Cell
                key={i}
                fill={d.esPerdida ? 'var(--perdida)' : 'var(--ganancia)'}
                fillOpacity={0.85}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraficoExcedencia({
  resultado,
}: {
  resultado: ResultadoSimulacion;
}) {
  const datos = useMemo(
    () =>
      resultado.excedencia.x.map((x, i) => ({
        x,
        p: resultado.excedencia.p[i],
      })),
    [resultado],
  );

  return (
    <div
      role="img"
      aria-label="Curva de excedencia: probabilidad de superar cada nivel de utilidad."
    >
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={datos} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borde-suave)" />
          <XAxis
            dataKey="x"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v) => fmtCopCompacto(Number(v))}
            tick={FUENTE_EJE}
            tickCount={6}
            tickLine={false}
          />
          <YAxis
            domain={[0, 1]}
            tickFormatter={(v) => fmtPct(Number(v), 0)}
            width={48}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <Tooltip
            formatter={(valor: unknown) => [
              fmtPct(Number(valor)),
              'P(utilidad > x)',
            ]}
            labelFormatter={(x: unknown) => `x = ${fmtCopCompacto(Number(x))}`}
          />
          <ReferenceLine x={0} stroke="var(--perdida)" strokeDasharray="5 3" />
          <Line
            type="monotone"
            dataKey="p"
            stroke="var(--tinta)"
            strokeWidth={2.2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraficoTornado({
  resultado,
}: {
  resultado: ResultadoSimulacion;
}) {
  const datos = useMemo(
    () =>
      resultado.tornado.map((f) => ({
        nombre: ETIQUETAS_VARIABLE[f.variable],
        rho: f.rhoSpearman,
      })),
    [resultado],
  );

  return (
    <div
      role="img"
      aria-label={`Tornado de sensibilidad; variable dominante: ${
        datos[0]?.nombre ?? '—'
      }.`}
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={datos}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borde-suave)" />
          <XAxis
            type="number"
            domain={[-1, 1]}
            ticks={[-1, -0.5, 0, 0.5, 1]}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="nombre"
            width={140}
            tick={{ fontSize: 12 }}
            tickLine={false}
          />
          <Tooltip
            formatter={(valor: unknown) => [
              fmtNum(Number(valor), 2),
              'rho de Spearman',
            ]}
          />
          <ReferenceLine x={0} stroke="var(--borde)" />
          <Bar dataKey="rho" barSize={16} isAnimationActive={false}>
            {datos.map((d, i) => (
              <Cell
                key={i}
                fill={d.rho >= 0 ? 'var(--ganancia)' : 'var(--perdida)'}
                fillOpacity={0.9}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraficoRiesgoCondicional({
  resultado,
}: {
  resultado: ResultadoSimulacion;
}) {
  const variablesTop = useMemo(
    () =>
      resultado.tornado
        .filter((f) => f.absRho > 0.02)
        .slice(0, 3)
        .map((f) => f.variable),
    [resultado],
  );

  const datos = useMemo(() => {
    const filas: Array<Record<string, number>> = [1, 2, 3, 4, 5].map(
      (quintil) => ({ quintil }),
    );
    for (const fila of resultado.riesgoCondicional) {
      if (!variablesTop.includes(fila.variable)) continue;
      const destino = filas[fila.quintil - 1];
      if (destino) destino[fila.variable] = fila.probPerdida;
    }
    return filas;
  }, [resultado, variablesTop]);

  return (
    <div
      role="img"
      aria-label="Probabilidad de pérdida condicionada al quintil de cada variable dominante."
    >
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={datos} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--borde-suave)" />
          <XAxis
            dataKey="quintil"
            tickFormatter={(v) => `Q${v}`}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => fmtPct(Number(v), 0)}
            width={48}
            tick={FUENTE_EJE}
            tickLine={false}
          />
          <Tooltip
            formatter={(valor: unknown, nombre: unknown) => [
              fmtPct(Number(valor)),
              ETIQUETAS_VARIABLE[nombre as keyof typeof ETIQUETAS_VARIABLE] ??
                String(nombre),
            ]}
            labelFormatter={(q: unknown) =>
              `Quintil ${q} (1 = valores bajos)`
            }
          />
          <Legend
            formatter={(valor) =>
              ETIQUETAS_VARIABLE[valor as keyof typeof ETIQUETAS_VARIABLE] ??
              String(valor)
            }
            wrapperStyle={{ fontSize: 12 }}
          />
          <ReferenceLine
            y={resultado.metricas.probPerdida}
            stroke="var(--texto-suave)"
            strokeDasharray="5 3"
          />
          {variablesTop.map((variable, i) => (
            <Line
              key={variable}
              type="monotone"
              dataKey={variable}
              stroke={COLORES_SERIES[i % COLORES_SERIES.length]}
              strokeWidth={2.2}
              dot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
