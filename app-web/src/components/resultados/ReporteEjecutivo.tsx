/**
 * Reporte ejecutivo — espejo del texto de `reportes.py`: resultado
 * central, riesgo de cola, palancas y lectura de riesgo con reglas
 * transparentes (umbral configurable, lógica visible), cerrando con los
 * límites del modelo.
 */

import type { ConfigSimulacion, ResultadoSimulacion } from '../../engine/types';
import {
  ETIQUETAS_VARIABLE,
  fmtCop,
  fmtNum,
  fmtPct,
} from '../../utils/formato';

export function ReporteEjecutivo({
  resultado,
  config,
}: {
  resultado: ResultadoSimulacion;
  config: ConfigSimulacion;
}) {
  const m = resultado.metricas;
  const p = m.percentiles;
  const dominante = resultado.tornado[0];
  const alerta = m.probPerdida > config.umbralAlertaPerdida;

  return (
    <div className="reporte">
      <div className="reporte__bloque">
        <p className="reporte__rubro">Resultado central</p>
        <p>Utilidad mediana (P50): {fmtCop(m.mediana)}</p>
        <p>
          Rango P10–P90: {fmtCop(p.p10)} a {fmtCop(p.p90)}
        </p>
        <p>Probabilidad de pérdida: {fmtPct(m.probPerdida)}</p>
        <p>Margen mediano sobre ingresos: {fmtPct(m.margenMedianoPct)}</p>
      </div>

      <div className="reporte__bloque">
        <p className="reporte__rubro">
          Riesgo de cola (severidad, no solo frecuencia)
        </p>
        <p>
          VaR 95 % — pérdida que solo se excede el 5 % de las veces:{' '}
          {fmtCop(m.var95)}
        </p>
        <p>
          CVaR 95 % — pérdida esperada dentro de ese 5 % peor:{' '}
          {fmtCop(m.cvar95)}
        </p>
      </div>

      <div className="reporte__bloque">
        <p className="reporte__rubro">Palancas</p>
        <p>
          Variable dominante del resultado:{' '}
          {ETIQUETAS_VARIABLE[dominante.variable]} (rho Spearman{' '}
          {dominante.rhoSpearman >= 0 ? '+' : ''}
          {fmtNum(dominante.rhoSpearman, 2)})
        </p>
        {m.trmCriticaP50 !== null && (
          <>
            <p>
              TRM crítica de equilibrio (P50):{' '}
              {fmtNum(m.trmCriticaP50)} COP/USD
            </p>
            <p>
              TRM crítica P90 (colchón):{' '}
              {m.trmCriticaP90 !== null ? fmtNum(m.trmCriticaP90) : '—'}{' '}
              COP/USD
            </p>
          </>
        )}
      </div>

      <div className="reporte__bloque">
        <p className="reporte__rubro">Lectura de riesgo</p>
        {alerta ? (
          <p>
            ⚠️ P(pérdida) = {fmtPct(m.probPerdida)} supera el umbral de
            alerta ({fmtPct(config.umbralAlertaPerdida, 0)}). Riesgo
            material: evalúe fijar «
            {ETIQUETAS_VARIABLE[dominante.variable]}» (contrato, tarifa o
            cobertura) y re-simule antes de comprometer la operación.
          </p>
        ) : (
          <p>
            ✅ P(pérdida) = {fmtPct(m.probPerdida)}, por debajo del umbral
            de alerta ({fmtPct(config.umbralAlertaPerdida, 0)}). El riesgo
            residual se concentra en la cola: revise CVaR y el gráfico de
            riesgo condicional antes de decidir.
          </p>
        )}
        {config.cobertura === null && (
          <p>
            Sin cobertura cambiaria declarada: re-simule con un forward
            para cuantificar cuánta probabilidad de pérdida elimina y a qué
            costo.
          </p>
        )}
      </div>

      <div className="reporte__limites">
        <p className="reporte__rubro">Límites del modelo — leer antes de decidir</p>
        <p>
          Los resultados dependen íntegramente de las distribuciones y
          fuentes declaradas en la configuración: si los insumos son
          débiles, la salida es basura con formato probabilístico. Esta
          herramienta estima distribuciones bajo supuestos declarados; NO
          predice el futuro, NO garantiza rentabilidad y NO sustituye
          asesoría financiera, cambiaria, aduanera o legal.
        </p>
      </div>
    </div>
  );
}
