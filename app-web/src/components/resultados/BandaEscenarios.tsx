/**
 * Banda de escenarios — la firma visual del tablero: todo el rango de
 * resultados en una sola franja. Zona roja = pérdida, banda azul tinta =
 * P10–P90, rombo dorado = mediana. Comunica de un vistazo lo que un
 * promedio esconde: la forma del riesgo.
 */

import type { Metricas } from '../../engine/types';
import { fmtCopCompacto, fmtPct } from '../../utils/formato';

const ANCHO = 800;
const ALTO = 118;
const IZQ = 14;
const DER = ANCHO - 14;
const Y_ZONA = 18;
const ALTO_ZONA = 52;
const Y_BANDA = 34;
const ALTO_BANDA = 20;

export function BandaEscenarios({ metricas }: { metricas: Metricas }) {
  const p = metricas.percentiles;
  const margen = (p.p99 - p.p1) * 0.04 || 1;
  const min = Math.min(p.p1, 0) - margen;
  const max = Math.max(p.p99, 0) + margen;
  const x = (v: number) => IZQ + ((v - min) / (max - min)) * (DER - IZQ);

  const xCero = x(0);
  const resumen =
    `Banda de escenarios: pérdida en ${fmtPct(metricas.probPerdida)} de los ` +
    `casos; banda P10 a P90 de ${fmtCopCompacto(p.p10)} a ` +
    `${fmtCopCompacto(p.p90)}; mediana ${fmtCopCompacto(p.p50)}.`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        width="100%"
        role="img"
        aria-label={resumen}
        style={{ display: 'block' }}
      >
        {/* Zonas de pérdida y ganancia */}
        <rect
          x={IZQ}
          y={Y_ZONA}
          width={Math.max(0, Math.min(xCero, DER) - IZQ)}
          height={ALTO_ZONA}
          fill="var(--perdida-fondo)"
        />
        <rect
          x={Math.max(IZQ, xCero)}
          y={Y_ZONA}
          width={Math.max(0, DER - Math.max(IZQ, xCero))}
          height={ALTO_ZONA}
          fill="var(--ganancia-fondo)"
        />
        {/* Eje base */}
        <line
          x1={IZQ}
          y1={Y_ZONA + ALTO_ZONA}
          x2={DER}
          y2={Y_ZONA + ALTO_ZONA}
          stroke="var(--borde)"
          strokeWidth={1}
        />
        {/* Línea de cero */}
        {xCero >= IZQ && xCero <= DER && (
          <g>
            <line
              x1={xCero}
              y1={Y_ZONA - 6}
              x2={xCero}
              y2={Y_ZONA + ALTO_ZONA + 6}
              stroke="var(--perdida)"
              strokeWidth={1.6}
              strokeDasharray="5 3"
            />
            <text
              x={xCero}
              y={Y_ZONA + ALTO_ZONA + 22}
              textAnchor="middle"
              fontFamily="var(--fuente-datos)"
              fontSize={11}
              fill="var(--perdida)"
            >
              $0 — punto de pérdida
            </text>
          </g>
        )}
        {/* Banda P10–P90 */}
        <rect
          x={x(p.p10)}
          y={Y_BANDA}
          width={Math.max(2, x(p.p90) - x(p.p10))}
          height={ALTO_BANDA}
          rx={ALTO_BANDA / 2}
          fill="var(--tinta)"
          fillOpacity={0.88}
        />
        {/* Mediana: rombo dorado */}
        <rect
          x={x(p.p50) - 7}
          y={Y_BANDA + ALTO_BANDA / 2 - 7}
          width={14}
          height={14}
          fill="var(--cinta)"
          stroke="#fff"
          strokeWidth={1.5}
          transform={`rotate(45 ${x(p.p50)} ${Y_BANDA + ALTO_BANDA / 2})`}
        />
        {/* Etiquetas */}
        <text
          x={x(p.p10)}
          y={Y_ZONA + ALTO_ZONA + 22}
          textAnchor="middle"
          fontFamily="var(--fuente-datos)"
          fontSize={11}
          fill="var(--texto-suave)"
        >
          P10 {fmtCopCompacto(p.p10)}
        </text>
        <text
          x={x(p.p90)}
          y={Y_ZONA + ALTO_ZONA + 22}
          textAnchor="middle"
          fontFamily="var(--fuente-datos)"
          fontSize={11}
          fill="var(--texto-suave)"
        >
          P90 {fmtCopCompacto(p.p90)}
        </text>
        <text
          x={x(p.p50)}
          y={Y_BANDA - 8}
          textAnchor="middle"
          fontFamily="var(--fuente-datos)"
          fontSize={12}
          fontWeight={600}
          fill="var(--tinta)"
        >
          Mediana {fmtCopCompacto(p.p50)}
        </text>
        <text
          x={IZQ}
          y={12}
          fontFamily="var(--fuente-datos)"
          fontSize={10.5}
          fill="var(--texto-suave)"
        >
          P1 {fmtCopCompacto(p.p1)}
        </text>
        <text
          x={DER}
          y={12}
          textAnchor="end"
          fontFamily="var(--fuente-datos)"
          fontSize={10.5}
          fill="var(--texto-suave)"
        >
          P99 {fmtCopCompacto(p.p99)}
        </text>
      </svg>
    </div>
  );
}
