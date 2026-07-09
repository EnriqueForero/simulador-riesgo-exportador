/**
 * Mesa de configuración: la ficha determinística, las seis variables de
 * incertidumbre, las correlaciones, la cobertura forward opcional y los
 * parámetros de ejecución. Única fuente de edición de la ConfigSimulacion.
 */

import { useRef, useState } from 'react';

import type {
  ConfigSimulacion,
  Correlacion,
  Incoterm,
  NombreVariable,
} from '../../engine/types';
import { REGLAS_INCOTERM, VARIABLES_REQUERIDAS } from '../../engine/types';
import {
  nombreArchivoConfig,
  parsearConfig,
  serializarConfig,
} from '../../utils/configArchivo';
import { ETIQUETAS_VARIABLE } from '../../utils/formato';
import { CampoNumero } from './CampoNumero';
import { TarjetaVariable } from './TarjetaVariable';

interface Props {
  config: ConfigSimulacion;
  onCambiar: (config: ConfigSimulacion) => void;
  onSimular: () => void;
  onRestablecer: () => void;
  ejecutando: boolean;
}

const DESCRIPCION_INCOTERM: Record<Incoterm, string> = {
  FOB: 'El exportador entrega en puerto de origen: no asume flete, seguro ni arancel.',
  CFR: 'El exportador paga el flete internacional; seguro y arancel corren por el comprador.',
  CIF: 'El exportador paga flete y seguro; el arancel corre por el comprador.',
  DDP: 'El exportador asume flete, seguro y arancel de destino (máxima exposición).',
};

const OPCIONES_N = [
  { valor: 10_000, etiqueta: '10.000 — exploración rápida' },
  { valor: 50_000, etiqueta: '50.000' },
  { valor: 100_000, etiqueta: '100.000 — recomendado' },
  { valor: 300_000, etiqueta: '300.000' },
  { valor: 1_000_000, etiqueta: '1.000.000 — máxima resolución' },
];

export function PanelConfiguracion({
  config,
  onCambiar,
  onSimular,
  onRestablecer,
  ejecutando,
}: Props) {
  const { ficha } = config;
  const selectorArchivo = useRef<HTMLInputElement>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [avisoCarga, setAvisoCarga] = useState<string | null>(null);

  function guardarConfig(): void {
    const blob = new Blob([serializarConfig(config)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivoConfig(config);
    enlace.click();
    URL.revokeObjectURL(url);
  }

  async function cargarConfig(
    e: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // permite recargar el mismo archivo después
    if (!archivo) return;
    setErrorCarga(null);
    setAvisoCarga(null);
    const resultado = parsearConfig(await archivo.text());
    if (!resultado.ok) {
      setErrorCarga(resultado.error);
      return;
    }
    onCambiar(resultado.config);
    setAvisoCarga(
      `Configuración cargada de «${archivo.name}»` +
        (resultado.versionArchivo
          ? ` (guardada con modelo v${resultado.versionArchivo}).`
          : '.'),
    );
  }

  const fijarFicha = (cambios: Partial<typeof ficha>) =>
    onCambiar({ ...config, ficha: { ...ficha, ...cambios } });

  const fijarCorrelacion = (indice: number, cambios: Partial<Correlacion>) => {
    const correlaciones = config.correlaciones.map((c, i) =>
      i === indice ? { ...c, ...cambios } : c,
    );
    onCambiar({ ...config, correlaciones });
  };

  return (
    <aside className="panel" aria-label="Configuración de la simulación">
      <div className="panel__seccion">
        <h2 className="panel__titulo">Ficha de la operación</h2>
        <span className="cinta cinta--corta" aria-hidden="true" />
        <div className="campos">
          <label className="campo">
            <span className="campo__etiqueta">Producto</span>
            <input
              type="text"
              value={ficha.producto}
              onChange={(e) => fijarFicha({ producto: e.target.value })}
            />
          </label>
          <label className="campo">
            <span className="campo__etiqueta">Mercado destino</span>
            <input
              type="text"
              value={ficha.mercadoDestino}
              onChange={(e) => fijarFicha({ mercadoDestino: e.target.value })}
            />
          </label>
          <label className="campo">
            <span className="campo__etiqueta">Incoterm</span>
            <select
              value={ficha.incoterm}
              onChange={(e) =>
                fijarFicha({ incoterm: e.target.value as Incoterm })
              }
            >
              {(Object.keys(REGLAS_INCOTERM) as Incoterm[]).map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </label>
          <CampoNumero
            etiqueta="Volumen"
            valor={ficha.volumenTon}
            onCambiar={(v) => fijarFicha({ volumenTon: v })}
            sufijo="ton"
            min={0}
          />
          <p className="campo__ayuda campo--completo">
            {DESCRIPCION_INCOTERM[ficha.incoterm]}
          </p>
          <CampoNumero
            etiqueta="Costo de producción"
            valor={ficha.costoProduccionCopTon}
            onCambiar={(v) => fijarFicha({ costoProduccionCopTon: v })}
            sufijo="COP/ton"
            min={0}
          />
          <CampoNumero
            etiqueta="Costos fijos del envío"
            valor={ficha.costosFijosCop}
            onCambiar={(v) => fijarFicha({ costosFijosCop: v })}
            sufijo="COP"
            min={0}
            ayuda="Transporte interno, agenciamiento, portuarios de origen."
          />
          <CampoNumero
            etiqueta="Comisión comercial"
            valor={ficha.comisionPct}
            onCambiar={(v) => fijarFicha({ comisionPct: v })}
            escala={100}
            sufijo="%"
            min={0}
            max={99}
          />
          <CampoNumero
            etiqueta="Plazo de pago"
            valor={ficha.plazoPagoDias}
            onCambiar={(v) => fijarFicha({ plazoPagoDias: Math.round(v) })}
            sufijo="días"
            min={0}
          />
          <CampoNumero
            etiqueta="Costo de capital (E.A.)"
            valor={ficha.tasaFinancieraEa}
            onCambiar={(v) => fijarFicha({ tasaFinancieraEa: v })}
            escala={100}
            sufijo="%"
            min={0}
            ayuda="Financia los costos COP durante el plazo de pago."
          />
        </div>
      </div>

      <div className="panel__seccion">
        <h2 className="panel__titulo">Variables de incertidumbre</h2>
        <span className="cinta cinta--corta" aria-hidden="true" />
        <p className="panel__descripcion">
          Cada variable declara su distribución y su fuente. El motor
          rechaza distribuciones que produzcan valores económicamente
          imposibles (p. ej. aranceles negativos).
        </p>
        <div className="variables">
          {VARIABLES_REQUERIDAS.map((nombre) => (
            <TarjetaVariable
              key={nombre}
              variable={config.variables[nombre]}
              onCambiar={(variable) =>
                onCambiar({
                  ...config,
                  variables: { ...config.variables, [nombre]: variable },
                })
              }
            />
          ))}
        </div>
      </div>

      <div className="panel__seccion">
        <h2 className="panel__titulo">Correlaciones entre insumos</h2>
        <span className="cinta cinta--corta" aria-hidden="true" />
        <p className="panel__descripcion">
          Correlación de rango objetivo (−1 a 1), inducida vía cópula
          gaussiana. Magnitudes por juicio experto deben recalibrarse con
          series históricas.
        </p>
        {config.correlaciones.map((c, i) => (
          <div className="correlacion" key={`${c.a}-${c.b}-${i}`}>
            <select
              aria-label="Variable A"
              value={c.a}
              onChange={(e) =>
                fijarCorrelacion(i, { a: e.target.value as NombreVariable })
              }
            >
              {VARIABLES_REQUERIDAS.map((n) => (
                <option key={n} value={n}>
                  {ETIQUETAS_VARIABLE[n]}
                </option>
              ))}
            </select>
            <select
              aria-label="Variable B"
              value={c.b}
              onChange={(e) =>
                fijarCorrelacion(i, { b: e.target.value as NombreVariable })
              }
            >
              {VARIABLES_REQUERIDAS.map((n) => (
                <option key={n} value={n}>
                  {ETIQUETAS_VARIABLE[n]}
                </option>
              ))}
            </select>
            <input
              type="number"
              aria-label="Coeficiente rho"
              step={0.05}
              min={-0.95}
              max={0.95}
              value={c.rho}
              onChange={(e) =>
                fijarCorrelacion(i, { rho: Number(e.target.value) })
              }
            />
            <button
              type="button"
              className="boton--icono"
              aria-label="Eliminar correlación"
              onClick={() =>
                onCambiar({
                  ...config,
                  correlaciones: config.correlaciones.filter(
                    (_, j) => j !== i,
                  ),
                })
              }
            >
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          className="boton boton--fantasma"
          onClick={() =>
            onCambiar({
              ...config,
              correlaciones: [
                ...config.correlaciones,
                { a: 'precio_usd_ton', b: 'trm', rho: 0.2 },
              ],
            })
          }
        >
          Agregar correlación
        </button>
      </div>

      <div className="panel__seccion">
        <h2 className="panel__titulo">Cobertura cambiaria (forward)</h2>
        <span className="cinta cinta--corta" aria-hidden="true" />
        <label className="campo" style={{ flexDirection: 'row', gap: 8 }}>
          <input
            type="checkbox"
            checked={config.cobertura !== null}
            onChange={(e) =>
              onCambiar({
                ...config,
                cobertura: e.target.checked
                  ? { pctCubierto: 0.5, tasaForward: 4_100 }
                  : null,
              })
            }
          />
          <span>Cubrir parte de la exposición neta en USD</span>
        </label>
        {config.cobertura && (
          <div className="campos">
            <CampoNumero
              etiqueta="Porción cubierta"
              valor={config.cobertura.pctCubierto}
              onCambiar={(v) =>
                onCambiar({
                  ...config,
                  cobertura: { ...config.cobertura!, pctCubierto: v },
                })
              }
              escala={100}
              sufijo="%"
              min={0}
              max={100}
            />
            <CampoNumero
              etiqueta="Tasa forward"
              valor={config.cobertura.tasaForward}
              onCambiar={(v) =>
                onCambiar({
                  ...config,
                  cobertura: { ...config.cobertura!, tasaForward: v },
                })
              }
              sufijo="COP/USD"
              min={0}
            />
          </div>
        )}
      </div>

      <div className="panel__seccion">
        <h2 className="panel__titulo">Ejecución</h2>
        <span className="cinta cinta--corta" aria-hidden="true" />
        <div className="campos">
          <label className="campo">
            <span className="campo__etiqueta">Escenarios</span>
            <select
              value={config.nSimulaciones}
              onChange={(e) =>
                onCambiar({ ...config, nSimulaciones: Number(e.target.value) })
              }
            >
              {OPCIONES_N.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <CampoNumero
            etiqueta="Semilla"
            valor={config.semilla}
            onCambiar={(v) => onCambiar({ ...config, semilla: Math.round(v) })}
            ayuda="Misma semilla ⇒ resultados idénticos."
          />
          <CampoNumero
            etiqueta="Umbral de alerta"
            valor={config.umbralAlertaPerdida}
            onCambiar={(v) =>
              onCambiar({ ...config, umbralAlertaPerdida: v })
            }
            escala={100}
            sufijo="%"
            min={1}
            max={99}
            ayuda="P(pérdida) desde la cual el veredicto marca riesgo material."
            completo
          />
        </div>
      </div>

      <div className="panel__seccion">
        <button
          type="button"
          className="boton boton--primario"
          onClick={onSimular}
          disabled={ejecutando}
          aria-busy={ejecutando}
        >
          {ejecutando ? 'Simulando…' : 'Ejecutar simulación'}
        </button>
        <button
          type="button"
          className="boton boton--fantasma"
          onClick={onRestablecer}
          disabled={ejecutando}
        >
          Restablecer caso demo (ilustrativo)
        </button>

        <div className="config-archivo">
          <p className="config-archivo__nota">
            Guarde la configuración calibrada como archivo y cárguela en la
            próxima sesión: nada se pierde al cerrar la página.
          </p>
          <div className="config-archivo__botones">
            <button
              type="button"
              className="boton boton--fantasma"
              onClick={guardarConfig}
              disabled={ejecutando}
            >
              Guardar configuración (JSON)
            </button>
            <button
              type="button"
              className="boton boton--fantasma"
              onClick={() => selectorArchivo.current?.click()}
              disabled={ejecutando}
            >
              Cargar configuración…
            </button>
            <input
              ref={selectorArchivo}
              type="file"
              accept=".json,application/json"
              aria-label="Archivo de configuración"
              style={{ display: 'none' }}
              onChange={cargarConfig}
            />
          </div>
          {errorCarga && (
            <div className="banner banner--error config-archivo__error" role="alert">
              <strong>No se cargó la configuración: </strong>
              {errorCarga}
            </div>
          )}
          {avisoCarga && (
            <p className="config-archivo__aviso" role="status">
              {avisoCarga}
            </p>
          )}
        </div>
      </div>
    </aside>
  );
}
