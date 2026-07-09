/**
 * Editor de una variable de incertidumbre: distribución, parámetros
 * dinámicos y fuente (trazabilidad obligatoria). Al cambiar de
 * distribución se proponen parámetros por defecto en la escala de la
 * variable, derivados de su valor central actual.
 */

import { useRef, useState } from 'react';

import type { Distribucion, VariableAleatoria } from '../../engine/types';
import { DISTRIBUCIONES } from '../../engine/types';
import {
  ETIQUETAS_DISTRIBUCION,
  ETIQUETAS_VARIABLE,
  UNIDADES_VARIABLE,
} from '../../utils/formato';
import { parseSerie as parseLista } from '../../utils/parseSerie';
import { CampoNumero } from './CampoNumero';

interface Props {
  variable: VariableAleatoria;
  onCambiar: (variable: VariableAleatoria) => void;
}

type Params = Record<string, number | number[]>;

function centroDe(p: Params): number {
  const candidatos = [p.media, p.valor, p.moda];
  for (const c of candidatos) {
    if (typeof c === 'number' && Number.isFinite(c) && c !== 0) return c;
  }
  if (typeof p.minimo === 'number' && typeof p.maximo === 'number') {
    return (p.minimo + p.maximo) / 2;
  }
  if (Array.isArray(p.valores) && p.valores.length > 0) {
    return p.valores.reduce((s, v) => s + v, 0) / p.valores.length;
  }
  return 1;
}

function parametrosPorDefecto(d: Distribucion, centro: number): Params {
  const c = centro === 0 ? 1 : centro;
  switch (d) {
    case 'normal':
    case 'lognormal':
      return { media: c, desviacion: Math.abs(c) * 0.1 };
    case 'normal_truncada':
      return {
        media: c,
        desviacion: Math.abs(c) * 0.1,
        minimo: c * 0.6,
        maximo: c * 1.4,
      };
    case 'triangular':
    case 'pert':
      return { minimo: c * 0.8, moda: c, maximo: c * 1.3 };
    case 'beta':
      return {
        alfa: 2,
        beta: 18,
        minimo: 0,
        maximo: Math.abs(c) <= 0.5 ? Math.max(Math.abs(c) * 4, 0.1) : c * 2,
      };
    case 'uniforme':
      return { minimo: c * 0.8, maximo: c * 1.2 };
    case 'discreta':
      return { valores: [c], probabilidades: [1] };
    case 'bootstrap':
      return { datos: [] };
    case 'constante':
      return { valor: c };
  }
}


function EditorLista({
  etiqueta,
  valores,
  onCambiar,
  ayuda,
  areaTexto,
}: {
  etiqueta: string;
  valores: number[];
  onCambiar: (valores: number[]) => void;
  ayuda?: string;
  areaTexto?: boolean;
}) {
  const [texto, setTexto] = useState(() => valores.join(', '));
  const [invalido, setInvalido] = useState(false);
  const externo = useRef(JSON.stringify(valores));

  const serial = JSON.stringify(valores);
  if (serial !== externo.current) {
    externo.current = serial;
    if (JSON.stringify(parseLista(texto)) !== serial) {
      setTexto(valores.join(', '));
      setInvalido(false);
    }
  }

  const manejar = (t: string) => {
    setTexto(t);
    const parseado = parseLista(t);
    if (parseado === null) {
      setInvalido(true);
      return;
    }
    setInvalido(false);
    externo.current = JSON.stringify(parseado);
    onCambiar(parseado);
  };

  return (
    <label className="campo campo--completo">
      <span className="campo__etiqueta">{etiqueta}</span>
      {areaTexto ? (
        <textarea value={texto} onChange={(e) => manejar(e.target.value)} />
      ) : (
        <input
          type="text"
          value={texto}
          onChange={(e) => manejar(e.target.value)}
        />
      )}
      {invalido ? (
        <span className="campo__error">
          Solo números separados por coma o espacio (decimales con punto).
        </span>
      ) : (
        ayuda && <span className="campo__ayuda">{ayuda}</span>
      )}
    </label>
  );
}

export function TarjetaVariable({ variable, onCambiar }: Props) {
  const p = variable.parametros;
  const fijar = (cambios: Params) =>
    onCambiar({ ...variable, parametros: { ...p, ...cambios } });
  const numero = (clave: string, respaldo = 0): number =>
    typeof p[clave] === 'number' ? (p[clave] as number) : respaldo;

  const cambiarDistribucion = (d: Distribucion) =>
    onCambiar({
      ...variable,
      distribucion: d,
      parametros: parametrosPorDefecto(d, centroDe(p)),
    });

  const esIlustrativa = variable.fuente.toUpperCase().includes('ILUSTRATIVO');
  const datos = Array.isArray(p.datos) ? (p.datos as number[]) : [];

  return (
    <div className="variable">
      <div className="variable__cabecera">
        <span className="variable__nombre">
          {ETIQUETAS_VARIABLE[variable.nombre]}{' '}
          <span style={{ color: 'var(--texto-suave)', fontWeight: 500 }}>
            · {UNIDADES_VARIABLE[variable.nombre]}
          </span>
        </span>
        <select
          aria-label={`Distribución de ${ETIQUETAS_VARIABLE[variable.nombre]}`}
          value={variable.distribucion}
          onChange={(e) => cambiarDistribucion(e.target.value as Distribucion)}
        >
          {DISTRIBUCIONES.map((d) => (
            <option key={d} value={d}>
              {ETIQUETAS_DISTRIBUCION[d]}
            </option>
          ))}
        </select>
      </div>

      <div className="campos">
        {(variable.distribucion === 'normal' ||
          variable.distribucion === 'lognormal') && (
          <>
            <CampoNumero
              etiqueta="Media"
              valor={numero('media')}
              onCambiar={(v) => fijar({ media: v })}
            />
            <CampoNumero
              etiqueta="Desviación"
              valor={numero('desviacion')}
              onCambiar={(v) => fijar({ desviacion: v })}
            />
          </>
        )}
        {variable.distribucion === 'normal_truncada' && (
          <>
            <CampoNumero
              etiqueta="Media"
              valor={numero('media')}
              onCambiar={(v) => fijar({ media: v })}
            />
            <CampoNumero
              etiqueta="Desviación"
              valor={numero('desviacion')}
              onCambiar={(v) => fijar({ desviacion: v })}
            />
            <CampoNumero
              etiqueta="Mínimo"
              valor={numero('minimo')}
              onCambiar={(v) => fijar({ minimo: v })}
            />
            <CampoNumero
              etiqueta="Máximo"
              valor={numero('maximo')}
              onCambiar={(v) => fijar({ maximo: v })}
            />
          </>
        )}
        {(variable.distribucion === 'triangular' ||
          variable.distribucion === 'pert') && (
          <>
            <CampoNumero
              etiqueta="Mínimo"
              valor={numero('minimo')}
              onCambiar={(v) => fijar({ minimo: v })}
            />
            <CampoNumero
              etiqueta="Más probable"
              valor={numero('moda')}
              onCambiar={(v) => fijar({ moda: v })}
            />
            <CampoNumero
              etiqueta="Máximo"
              valor={numero('maximo')}
              onCambiar={(v) => fijar({ maximo: v })}
            />
          </>
        )}
        {variable.distribucion === 'beta' && (
          <>
            <CampoNumero
              etiqueta="Alfa"
              valor={numero('alfa')}
              onCambiar={(v) => fijar({ alfa: v })}
            />
            <CampoNumero
              etiqueta="Beta"
              valor={numero('beta')}
              onCambiar={(v) => fijar({ beta: v })}
            />
            <CampoNumero
              etiqueta="Mínimo"
              valor={numero('minimo')}
              onCambiar={(v) => fijar({ minimo: v })}
            />
            <CampoNumero
              etiqueta="Máximo"
              valor={numero('maximo')}
              onCambiar={(v) => fijar({ maximo: v })}
            />
          </>
        )}
        {variable.distribucion === 'uniforme' && (
          <>
            <CampoNumero
              etiqueta="Mínimo"
              valor={numero('minimo')}
              onCambiar={(v) => fijar({ minimo: v })}
            />
            <CampoNumero
              etiqueta="Máximo"
              valor={numero('maximo')}
              onCambiar={(v) => fijar({ maximo: v })}
            />
          </>
        )}
        {variable.distribucion === 'constante' && (
          <CampoNumero
            etiqueta="Valor"
            valor={numero('valor')}
            onCambiar={(v) => fijar({ valor: v })}
            completo
          />
        )}
        {variable.distribucion === 'discreta' && (
          <>
            <EditorLista
              etiqueta="Escenarios (valores)"
              valores={Array.isArray(p.valores) ? (p.valores as number[]) : []}
              onCambiar={(v) => fijar({ valores: v })}
              ayuda="Ej. arancel: 0, 0.05, 0.10"
            />
            <EditorLista
              etiqueta="Probabilidades (suman 1)"
              valores={
                Array.isArray(p.probabilidades)
                  ? (p.probabilidades as number[])
                  : []
              }
              onCambiar={(v) => fijar({ probabilidades: v })}
              ayuda="Ej.: 0.85, 0.10, 0.05"
            />
          </>
        )}
        {variable.distribucion === 'bootstrap' && (
          <EditorLista
            etiqueta={`Serie histórica (n = ${datos.length}; mínimo 30)`}
            valores={datos}
            onCambiar={(v) => fijar({ datos: v })}
            ayuda="Pegue la serie (p. ej. TRM diaria del Banco de la República)."
            areaTexto
          />
        )}

        <label
          className={`campo campo--completo${
            esIlustrativa ? ' fuente-ilustrativa' : ''
          }`}
        >
          <span className="campo__etiqueta">
            Fuente del supuesto (obligatoria para uso institucional)
          </span>
          <input
            type="text"
            value={variable.fuente}
            onChange={(e) => onCambiar({ ...variable, fuente: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
